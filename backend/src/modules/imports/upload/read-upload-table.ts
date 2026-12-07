import { type XlsxReader } from '../../../common/xlsx/xlsx.ports';
import { XlsxFileError } from '../../../common/xlsx/xlsx.types';
import type { ImportColumn } from '../columns/import-column';
import { type ImportTable, readImportTable } from '../columns/import-table';
import {
  importFileInvalid,
  requireXlsxUpload,
  type UploadedXlsxFile,
} from './uploaded-file';

/**
 * Принятый файл → таблица под заголовком шаблона. Любая причина отклонить файл целиком
 * (формат, zip-бомба, нет колонок, нет данных, слишком много строк) — 422 `IMPORT_FILE_INVALID`.
 */
export async function readUploadTable<K extends string>(
  reader: XlsxReader,
  file: UploadedXlsxFile | undefined,
  columns: readonly ImportColumn<K>[],
): Promise<{ upload: UploadedXlsxFile; table: ImportTable<K> }> {
  const upload = requireXlsxUpload(file);
  try {
    const sheets = await reader.read(upload.buffer);
    return { upload, table: readImportTable(sheets, columns) };
  } catch (error: unknown) {
    if (error instanceof XlsxFileError) {
      throw importFileInvalid(error);
    }
    throw error;
  }
}
