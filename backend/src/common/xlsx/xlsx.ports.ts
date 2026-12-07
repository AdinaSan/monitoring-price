import type { XlsxSheet, XlsxSheetSpec } from './xlsx.types';

/**
 * Чтение книги xlsx. Порт: реализация (библиотека) подменяется без изменения модулей загрузки.
 * Отклоняет .xls/.xlsb, повреждённые файлы и zip-бомбы — `XlsxFileError` с причиной.
 */
export abstract class XlsxReader {
  abstract read(content: Buffer): Promise<XlsxSheet[]>;
}

/**
 * Запись книги xlsx. Строки, похожие на формулу (`= + - @`), экранируются — пользовательские
 * данные из БД не исполняются в Excel получателя.
 */
export abstract class XlsxWriter {
  abstract write(sheets: readonly XlsxSheetSpec[]): Promise<Buffer>;
}
