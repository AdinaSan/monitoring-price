/** Ограничения загрузки и выгрузки xlsx (BE-2.04, BE-2.05). */

export const BYTES_PER_MEBIBYTE = 1024 * 1024;

export const XLSX_LIMITS = {
  /** Максимальный размер загружаемого файла, байт (10 МБ). */
  MAX_FILE_BYTES: 10 * BYTES_PER_MEBIBYTE,
  /**
   * Сумма распакованных частей файла, байт (защита от zip-бомбы). Лист на 20 000 строк
   * и 30 колонок — около 30 МБ XML, берём с запасом.
   */
  MAX_UNCOMPRESSED_BYTES: 150 * BYTES_PER_MEBIBYTE,
  /** Частей внутри архива xlsx (листы, стили, рисунки…). */
  MAX_ARCHIVE_ENTRIES: 2_000,
  /** Строк данных на листе. */
  MAX_DATA_ROWS: 20_000,
} as const;

/** Расширение принимаемых файлов. */
export const XLSX_EXTENSION = '.xlsx';

/** Расширения, которые узнаём и отклоняем с понятной причиной. */
export const LEGACY_EXCEL_EXTENSIONS = {
  xls: '.xls',
  xlsb: '.xlsb',
  xlsm: '.xlsm',
} as const;

export const XLSX_MIME_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Сигнатура zip (`PK\x03\x04`) — xlsx и xlsb это zip-архивы. */
export const ZIP_SIGNATURE = [0x50, 0x4b, 0x03, 0x04] as const;
/** Сигнатура OLE2 — старый двоичный .xls. */
export const OLE2_SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0] as const;

/** Часть архива, по которой узнаём двоичную книгу .xlsb. */
export const XLSB_WORKBOOK_ENTRY = 'xl/workbook.bin';
/** Часть архива, без которой книга xlsx не читается. */
export const XLSX_WORKBOOK_ENTRY = 'xl/workbook.xml';

/** Формат даты в выгружаемых ячейках. */
export const XLSX_DATE_FORMAT = 'dd.mm.yyyy';

/**
 * Первые символы, с которых Excel начинает формулу (CSV/формула-инъекция, OWASP):
 * такие строки при выгрузке экранируются апострофом.
 */
export const FORMULA_TRIGGER_CHARS = ['=', '+', '-', '@', '\t', '\r'] as const;
export const FORMULA_ESCAPE_PREFIX = "'";
