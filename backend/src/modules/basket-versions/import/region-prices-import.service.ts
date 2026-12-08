import { Injectable } from '@nestjs/common';
import type { ValidationFieldError } from '../../../common/dto/error-response.dto';
import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import {
  fieldError,
  validationFailed,
} from '../../../common/errors/field-errors';
import type { ActorContext } from '../../../common/http/actor-context';
import { Clock } from '../../../common/time/clock';
import { XlsxReader } from '../../../common/xlsx/xlsx.ports';
import { AuditAction, AuditEntity } from '../../audit/audit.enums';
import { AuditService } from '../../audit/audit.service';
import { readNumber, readText } from '../../imports/cells/cell-parsers';
import { describeColumns } from '../../imports/import-summary';
import { readUploadTable } from '../../imports/upload/read-upload-table';
import type { UploadedXlsxFile } from '../../imports/upload/uploaded-file';
import { BasketVersionWriterRepository } from '../basket-version-writer.repository';
import { BasketVersionsRepository } from '../basket-versions.repository';
import {
  type RegionPricesForm,
  type RegionPricesResult,
  RegionPriceSkipReason,
} from '../dto/region-prices-import.dto';
import {
  OurStorePricesWriter,
  type StorePriceEntry,
} from '../our-store-prices.writer';
import {
  BASKET_IMPORT_COLUMNS,
  BasketImportColumn as C,
} from './basket-import.columns';
import { PRICE_RULE } from './basket-row.mapper';

/** Колонки файла региона: код SAP, цена магазина и цена без акции (как в файле корзины). */
const REGION_PRICE_COLUMNS = BASKET_IMPORT_COLUMNS.filter((column) =>
  [C.SapCode, C.OurPrice, C.OurRegularPrice].includes(column.key),
).map((column) => ({ ...column, required: column.key !== C.OurRegularPrice }));

/** Сколько ошибок по ячейкам показываем в ответе 422. */
const MAX_REPORTED_ERRORS = 50;

/**
 * Загрузка цен магазина Korzinka отдельным файлом региона (BE-2.17; ответ 2.1, Q-42):
 * «Сап код», «Розн цена Korzinka», «Цена без промо Korzinka» → цены выбранного магазина
 * в этой версии корзины. Файл с ошибкой в ячейках не применяется (422 с адресами ячеек);
 * SKU, которых нет в версии, пропускаются и перечисляются в ответе. Пишется в аудит версии.
 */
@Injectable()
export class RegionPricesImportService {
  constructor(
    private readonly reader: XlsxReader,
    private readonly versions: BasketVersionsRepository,
    private readonly writer: BasketVersionWriterRepository,
    private readonly prices: OurStorePricesWriter,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async import(
    basketId: string,
    versionId: string,
    file: UploadedXlsxFile | undefined,
    form: RegionPricesForm,
    actor: ActorContext,
  ): Promise<RegionPricesResult> {
    if ((await this.versions.find(basketId, versionId)) === undefined) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    const ourStore = (await this.versions.activeOurStores()).find(
      (store) => store.id === form.our_store_id,
    );
    if (ourStore === undefined) throw new DomainException(ErrorCode.NOT_FOUND);
    const { upload, table } = await readUploadTable(
      this.reader,
      file,
      REGION_PRICE_COLUMNS,
    );
    const skuByCode = new Map(
      (await this.versions.items(versionId)).map((item) => [
        item.sku_code,
        item.sku_id,
      ]),
    );
    const errors: ValidationFieldError[] = [];
    const entries: StorePriceEntry[] = [];
    const skipped: RegionPricesResult['skipped'] = [];
    for (const row of table.rows) {
      const cell = (key: C) => row.cells.get(key) ?? null;
      const at = (key: C) => `rows.${String(row.rowNumber)}.${key}`;
      const code = readText(cell(C.SapCode));
      const price = readNumber(cell(C.OurPrice), PRICE_RULE);
      const regular = readNumber(cell(C.OurRegularPrice), PRICE_RULE);
      for (const [key, outcome] of [
        [C.SapCode, code],
        [C.OurPrice, price],
        [C.OurRegularPrice, regular],
      ] as const) {
        if (!outcome.ok)
          errors.push(fieldError(at(key), outcome.code, outcome.code));
      }
      if (!code.ok || !price.ok || !regular.ok) continue;
      if (code.value === null || price.value === null) {
        errors.push(
          fieldError(
            at(code.value === null ? C.SapCode : C.OurPrice),
            'value required',
            'value_required',
          ),
        );
        continue;
      }
      const skuId = skuByCode.get(code.value);
      if (skuId === undefined) {
        skipped.push({
          row: row.rowNumber,
          code: code.value,
          reason: RegionPriceSkipReason.NotInVersion,
        });
        continue;
      }
      entries.push({
        skuId,
        ourStoreId: ourStore.id,
        price: price.value,
        regularPrice: regular.value,
      });
    }
    if (errors.length > 0)
      throw validationFailed(errors.slice(0, MAX_REPORTED_ERRORS));
    const updated = await this.writer.transaction(async (tx) => {
      const count = await this.prices.upsert(tx, versionId, entries, {
        actorId: actor.actorId,
        now: this.clock.now(),
      });
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.BasketVersions,
          entityId: versionId,
          action: AuditAction.Import,
          diff: {
            our_store_id: ourStore.id,
            our_store_code: ourStore.code,
            prices: count,
            skipped: skipped.length,
            file_name: upload.originalname,
          },
        },
        tx,
      );
      return count;
    });
    return {
      our_store: { id: ourStore.id, code: ourStore.code },
      updated,
      skipped,
      columns: describeColumns(table),
    };
  }
}
