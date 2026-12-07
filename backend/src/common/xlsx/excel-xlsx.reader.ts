import { Injectable } from '@nestjs/common';
import readXlsxFile from 'read-excel-file/node';
import { XlsxReader } from './xlsx.ports';
import { type XlsxSheet, XlsxFileError, XlsxFileFailure } from './xlsx.types';
import { inspectXlsxArchive } from './zip-inspector';

/**
 * Чтение xlsx библиотекой `read-excel-file` (MIT, без нативных зависимостей, распаковка — fflate).
 * Перед разбором — `inspectXlsxArchive`: формат, zip-бомба. Даты с форматом даты приходят
 * как Date (полночь UTC), числа — number, ошибки формул (`#N/A`) — строкой или null.
 * Индекс строки = номер строки Excel − 1, индекс ячейки = номер колонки − 1 (пропуски сохраняются).
 */
@Injectable()
export class ExcelXlsxReader extends XlsxReader {
  async read(content: Buffer): Promise<XlsxSheet[]> {
    inspectXlsxArchive(content);
    try {
      const sheets = await readXlsxFile(content, { trim: true });
      return sheets.map((sheet) => ({ name: sheet.sheet, rows: sheet.data }));
    } catch (error: unknown) {
      if (error instanceof XlsxFileError) {
        throw error;
      }
      throw new XlsxFileError(XlsxFileFailure.FileCorrupted);
    }
  }
}
