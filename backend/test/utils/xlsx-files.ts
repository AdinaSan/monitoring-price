import type { Response } from 'supertest';
import { ExcelXlsxReader } from '../../src/common/xlsx/excel-xlsx.reader';
import { ExcelXlsxWriter } from '../../src/common/xlsx/excel-xlsx.writer';
import type {
  XlsxRow,
  XlsxSheet,
  XlsxSheetSpec,
} from '../../src/common/xlsx/xlsx.types';

const writer = new ExcelXlsxWriter();
const reader = new ExcelXlsxReader();

/** Книга xlsx из строк (первая — заголовок) — тем же адаптером, что и шаблоны сервера. */
export function xlsxOf(
  rows: readonly XlsxRow[],
  name = 'Лист1',
): Promise<Buffer> {
  return writer.write([{ name, rows, headerRows: 1 }]);
}

export function xlsxBook(sheets: readonly XlsxSheetSpec[]): Promise<Buffer> {
  return writer.write(sheets);
}

export function readXlsx(content: Buffer): Promise<XlsxSheet[]> {
  return reader.read(content);
}

/** Парсер supertest: тело ответа как Buffer (скачивание файла). */
export function binaryBody(
  response: Response,
  done: (error: Error | null, body: Buffer) => void,
): void {
  const chunks: Buffer[] = [];
  response.on('data', (chunk: Buffer) => chunks.push(chunk));
  response.on('end', () => {
    done(null, Buffer.concat(chunks));
  });
}

export function fileOf(body: unknown): Buffer {
  if (!Buffer.isBuffer(body)) {
    throw new Error('response body is not a file');
  }
  return body;
}
