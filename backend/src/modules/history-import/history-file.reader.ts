import type { XlsxReader } from '../../common/xlsx/xlsx.ports';
import {
  XlsxFileError,
  XlsxFileFailure,
  type XlsxSheet,
} from '../../common/xlsx/xlsx.types';
import type { BasketImportColumn } from '../basket-versions/import/basket-import.columns';
import {
  type ImportTable,
  readImportTable,
} from '../imports/columns/import-table';
import {
  importFileInvalid,
  requireXlsxUpload,
  type UploadedXlsxFile,
} from '../imports/upload/uploaded-file';
import {
  type CompetitorBlock,
  competitorBlocks,
} from './domain/competitor-blocks';
import {
  COMPETITOR_PRICE_HEADER,
  COMPETITOR_PRICE_KEY,
  HISTORY_COLUMNS,
} from './history-import.constants';

/** Лист прошлой волны: таблица под заголовком и блоки конкурентов. */
export interface HistorySheet {
  upload: UploadedXlsxFile;
  table: ImportTable<BasketImportColumn>;
  blocks: CompetitorBlock[];
}

/**
 * Файл прошлой волны в формате upd.xlsx → таблица и блоки конкурентов. Файл отклоняется целиком
 * (422 `IMPORT_FILE_INVALID`): не xlsx, нет колонок «Сап код», «Розн цена Korzinka», «Объём
 * продаж» или нет ни одного блока конкурента с «Розн цена» под названием.
 */
export async function readHistoryFile(
  reader: XlsxReader,
  file: UploadedXlsxFile | undefined,
): Promise<HistorySheet> {
  const upload = requireXlsxUpload(file);
  try {
    const sheets: XlsxSheet[] = await reader.read(upload.buffer);
    const table = readImportTable(sheets, HISTORY_COLUMNS);
    const blocks = competitorBlocks(table, sheets);
    if (blocks.length === 0) throw noCompetitors();
    return { upload, table, blocks };
  } catch (error: unknown) {
    if (error instanceof XlsxFileError) throw importFileInvalid(error);
    throw error;
  }
}

/** Нет блока конкурента (или ни один не сопоставлен с сетью): загружать нечего. */
export function noCompetitors(): XlsxFileError {
  return new XlsxFileError(XlsxFileFailure.MissingColumns, {
    missing: [COMPETITOR_PRICE_KEY],
    expected_headers: [COMPETITOR_PRICE_HEADER],
  });
}
