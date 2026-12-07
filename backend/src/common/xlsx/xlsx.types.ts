/** Значение ячейки после чтения: пустая ячейка — null; дата — Date (полночь UTC). */
export type XlsxCell = string | number | boolean | Date | null;

export type XlsxRow = readonly XlsxCell[];

/** Лист прочитанной книги. */
export interface XlsxSheet {
  readonly name: string;
  readonly rows: readonly XlsxRow[];
}

/** Лист для выгрузки. */
export interface XlsxSheetSpec {
  /** Имя листа, до 31 символа. */
  readonly name: string;
  readonly rows: readonly XlsxRow[];
  /** Сколько первых строк — заголовок: жирный шрифт и закрепление при прокрутке. */
  readonly headerRows?: number;
  /** Ширина колонок в символах. */
  readonly columnWidths?: readonly number[];
}

/** Почему файл не принят целиком (`details.reason` ошибки `IMPORT_FILE_INVALID`). */
export enum XlsxFileFailure {
  /** В запросе нет файла (поле `file`). */
  FileMissing = 'file_missing',
  /** Не xlsx: .xls, .xlsb, .xlsm, .csv или другой формат. */
  UnsupportedFormat = 'unsupported_format',
  /** Файл пустой (0 байт или нет листов). */
  FileEmpty = 'file_empty',
  /** Файл повреждён или это не книга Excel. */
  FileCorrupted = 'file_corrupted',
  /** Распакованный архив слишком большой или из слишком многих частей (защита от zip-бомбы). */
  ArchiveTooLarge = 'archive_too_large',
  /** Строк данных больше допустимого. */
  TooManyRows = 'too_many_rows',
  /** Ни на одном листе нет обязательных колонок. */
  MissingColumns = 'missing_columns',
  /** Одна колонка шаблона встречается в заголовке дважды. */
  DuplicateColumns = 'duplicate_columns',
  /** Под заголовком нет ни одной строки с данными. */
  NoDataRows = 'no_data_rows',
}

/** Формат, который узнали и отклонили (`details.format` при `unsupported_format`). */
export enum RejectedFileFormat {
  Xls = 'xls',
  Xlsb = 'xlsb',
  Xlsm = 'xlsm',
  Unknown = 'unknown',
}

export type XlsxFailureParams = Readonly<
  Record<string, string | number | readonly string[]>
>;

/** Файл не принят целиком: причина и параметры для сообщения пользователю. */
export class XlsxFileError extends Error {
  constructor(
    readonly reason: XlsxFileFailure,
    readonly params: XlsxFailureParams = {},
  ) {
    super(`xlsx file rejected: ${reason}`);
    this.name = XlsxFileError.name;
  }
}
