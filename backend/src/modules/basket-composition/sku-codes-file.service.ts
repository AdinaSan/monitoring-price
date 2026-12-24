import { Injectable } from '@nestjs/common';
import { XlsxReader } from '../../common/xlsx/xlsx.ports';
import { readText } from '../imports/cells/cell-parsers';
import type { ImportColumn } from '../imports/columns/import-column';
import { readUploadTable } from '../imports/upload/read-upload-table';
import type { UploadedXlsxFile } from '../imports/upload/uploaded-file';
import { COMPOSITION_LIST_MAX } from './composition.constants';
import { CompositionRepository } from './composition.repository';
import type { SkuCodesFileResult } from './dto/sku-codes-file.dto';

export const SKU_CODE_COLUMN = 'sap_code';

/** Единственная колонка файла со списком товаров. */
export const SKU_CODES_COLUMNS: readonly ImportColumn<
  typeof SKU_CODE_COLUMN
>[] = [
  {
    key: SKU_CODE_COLUMN,
    header: 'Сап код',
    aliases: ['Код SAP', 'SAP код', 'SAP', 'Код'],
    required: true,
  },
];

/** Сколько ненайденных кодов показываем в ответе. */
const REPORTED_CODES_MAX = 100;

/**
 * Список товаров корзины из файла (Q-61): одна колонка «Сап код». Ничего не сохраняет —
 * возвращает найденные SKU, чтобы мастер отметил их в списке, и коды, которых нет в справочнике.
 */
@Injectable()
export class SkuCodesFileService {
  constructor(
    private readonly reader: XlsxReader,
    private readonly repository: CompositionRepository,
  ) {}

  async read(file: UploadedXlsxFile | undefined): Promise<SkuCodesFileResult> {
    const { table } = await readUploadTable(
      this.reader,
      file,
      SKU_CODES_COLUMNS,
    );
    const codes: string[] = [];
    const seen = new Set<string>();
    let duplicates = 0;
    let unreadable = 0;
    for (const row of table.rows) {
      const outcome = readText(row.cells.get(SKU_CODE_COLUMN) ?? null);
      if (!outcome.ok) {
        unreadable += 1;
        continue;
      }
      if (outcome.value === null || outcome.value === '') continue;
      if (seen.has(outcome.value)) {
        duplicates += 1;
        continue;
      }
      seen.add(outcome.value);
      codes.push(outcome.value);
    }
    const found = await this.repository.skusByCodes(codes);
    const byCode = new Map(found.map((sku) => [sku.code, sku]));
    const active = codes.flatMap((code) => {
      const sku = byCode.get(code);
      return sku === undefined || sku.archivedAt !== null ? [] : [sku];
    });
    const unknown = codes.filter((code) => !byCode.has(code));
    const archived = codes.filter(
      (code) => (byCode.get(code)?.archivedAt ?? null) !== null,
    );
    return {
      items: active
        .slice(0, COMPOSITION_LIST_MAX)
        .map(({ id, code, name }) => ({ id, code, name, archived: false })),
      unknown_codes: unknown.slice(0, REPORTED_CODES_MAX),
      unknown_count: unknown.length,
      archived_codes: archived.slice(0, REPORTED_CODES_MAX),
      archived_count: archived.length,
      duplicates,
      unreadable,
      over_limit: Math.max(0, active.length - COMPOSITION_LIST_MAX),
    };
  }
}
