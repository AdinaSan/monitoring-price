import { XlsxFileError } from '../xlsx/xlsx.types';

/** Ошибка `XlsxFileError` из синхронного вызова (для проверки причины и параметров). */
export function xlsxFailureOf(work: () => unknown): XlsxFileError {
  try {
    work();
  } catch (error: unknown) {
    if (error instanceof XlsxFileError) {
      return error;
    }
    throw error;
  }
  throw new Error('expected XlsxFileError');
}
