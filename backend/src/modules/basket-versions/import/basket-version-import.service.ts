import { Injectable } from '@nestjs/common';
import { ImportStatus, SystemParameterKey } from '../../../common/enums';
import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import type { ActorContext } from '../../../common/http/actor-context';
import { Clock } from '../../../common/time/clock';
import { XlsxReader } from '../../../common/xlsx/xlsx.ports';
import { AppConfigService } from '../../../config/app-config.service';
import { BasketsService } from '../../baskets/baskets.service';
import {
  ImportRowFilter,
  type ImportSessionQuery,
} from '../../imports/dto/import-session.dto';
import { ImportSessionsService } from '../../imports/import-sessions.service';
import { IMPORT_FIRST_PAGE } from '../../imports/imports.constants';
import { readUploadTable } from '../../imports/upload/read-upload-table';
import type { UploadedXlsxFile } from '../../imports/upload/uploaded-file';
import { ParametersService } from '../../parameters/parameters.service';
import { SkusRepository } from '../../skus/skus.repository';
import { formatLocalDate } from '../../waves/schedule/local-date';
import { localDateOf } from '../../waves/schedule/time-zone';
import { toVersionRef } from '../basket-versions.mapper';
import { BasketVersionsRepository } from '../basket-versions.repository';
import { compareVersions } from '../comparison/version-comparison';
import type {
  BasketImportForm,
  BasketImportSession,
} from '../dto/basket-import.dto';
import { BASKET_IMPORT_COLUMNS } from './basket-import.columns';
import { BASKET_IMPORT_SPEC } from './basket-import.kind';
import { missingColumnIssues, resolveSalesPeriod } from './basket-file-issues';
import { checkBasketRows } from './basket-row.checks';
import { mapBasketRow } from './basket-row.mapper';
import { BasketVersionApplier } from './basket-version-applier';
import { detectStorePriceColumns, mapStorePrices } from './store-price-columns';
import { findCatalogSkus } from './catalog-lookup';

const FIRST_PAGE: ImportSessionQuery = {
  ...IMPORT_FIRST_PAGE,
  filter: ImportRowFilter.All,
};

/**
 * Загрузка версии корзины из xlsx (BE-2.05): файл по шаблону upd.xlsx → разбор ячеек →
 * проверка по справочнику и активной версии → сессия с отчётом и сравнением → применение
 * только без ошибок. Новая версия становится активной, но текущая волна дособирается
 * по своей версии: состав и веса из новой версии возьмёт следующая волна.
 */
@Injectable()
export class BasketVersionImportService {
  constructor(
    private readonly reader: XlsxReader,
    private readonly baskets: BasketsService,
    private readonly versions: BasketVersionsRepository,
    private readonly skus: SkusRepository,
    private readonly sessions: ImportSessionsService,
    private readonly applier: BasketVersionApplier,
    private readonly parameters: ParametersService,
    private readonly config: AppConfigService,
    private readonly clock: Clock,
  ) {}

  async upload(
    basketId: string,
    file: UploadedXlsxFile | undefined,
    form: BasketImportForm,
    actor: ActorContext,
  ): Promise<BasketImportSession> {
    await this.requireOpenBasket(basketId);
    const { upload, table } = await readUploadTable(
      this.reader,
      file,
      BASKET_IMPORT_COLUMNS,
    );
    const validFrom = form.valid_from ?? this.today();
    const storeColumns = detectStorePriceColumns(
      table.ignored,
      await this.versions.activeOurStores(),
    );
    const mapped = table.rows.map((row) => {
      const base = mapBasketRow(row, table);
      const store = mapStorePrices(row, storeColumns);
      return {
        ...base,
        store_prices: store.prices,
        issues: [...base.issues, ...store.issues],
      };
    });
    const active = await this.versions.active(basketId);
    const [skuByCode, previous, thresholdPercent] = await Promise.all([
      findCatalogSkus(
        this.skus,
        mapped.flatMap((row) => (row.code === null ? [] : [row.code])),
      ),
      active === undefined ? [] : this.versions.items(active.id),
      this.parameters.getInteger(
        SystemParameterKey.PriceDeviationThresholdPercent,
      ),
    ]);
    const { rows, items } = checkBasketRows(mapped, {
      table,
      skuByCode,
      previousBySku: new Map(previous.map((item) => [item.sku_id, item])),
      thresholdPercent,
      validFrom,
    });
    const period = resolveSalesPeriod(form, table, validFrom);
    const id = await this.sessions.create(
      BASKET_IMPORT_SPEC,
      {
        table,
        fileName: upload.originalname,
        fileSize: upload.size,
        fileIssues: [...missingColumnIssues(table), ...period.issues],
        details: {
          valid_from: validFrom,
          sales_period: period.period,
          base_version: active === undefined ? null : toVersionRef(active),
          comparison: compareVersions(previous, items),
          store_columns: storeColumns.map((column) => ({
            code: column.code,
            letter: column.letter,
            header: column.header,
            kind: column.kind,
          })),
        },
        basketId,
        baseVersionId: active?.id ?? null,
      },
      rows,
      actor,
    );
    return this.get(basketId, id, FIRST_PAGE);
  }

  async get(
    basketId: string,
    id: string,
    query: ImportSessionQuery,
  ): Promise<BasketImportSession> {
    const view = await this.sessions.load(BASKET_IMPORT_SPEC, id, basketId);
    const base = await this.sessions.present(BASKET_IMPORT_SPEC, view, query);
    return {
      ...base,
      basket_id: basketId,
      ...view.details,
      result: view.result,
    };
  }

  async apply(
    basketId: string,
    id: string,
    actor: ActorContext,
  ): Promise<BasketImportSession> {
    const view = await this.sessions.load(BASKET_IMPORT_SPEC, id, basketId);
    if (view.status !== ImportStatus.Applied) {
      this.sessions.assertApplicable(view);
      await this.applier.apply(basketId, view, actor);
    }
    return this.get(basketId, id, FIRST_PAGE);
  }

  discard(basketId: string, id: string, actor: ActorContext): Promise<void> {
    return this.sessions.discard(BASKET_IMPORT_SPEC, id, actor, basketId);
  }

  private async requireOpenBasket(basketId: string): Promise<void> {
    const record = await this.baskets.require(basketId);
    if (record.basket.archivedAt !== null) {
      throw new DomainException(ErrorCode.BASKET_ARCHIVED);
    }
  }

  private today(): string {
    return formatLocalDate(
      localDateOf(this.clock.now(), this.config.get('APP_TZ')),
    );
  }
}
