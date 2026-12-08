import {
  BYTES_PER_MEBIBYTE,
  XLSX_LIMITS,
} from '../../../common/xlsx/xlsx.constants';
import type { XlsxRow, XlsxSheetSpec } from '../../../common/xlsx/xlsx.types';
import type { ImportColumn } from '../columns/import-column';

/**
 * Общая часть xlsx-шаблонов загрузок (корзина, прошлая волна): заголовки берутся из колонок
 * парсера, поэтому шаблон не расходится с тем, что парсер узнаёт.
 */

/** Пометка обязательной колонки в заголовке шаблона: парсер её отбрасывает (`normalizeHeader`). */
export const REQUIRED_MARK = '*';

/** Общие листы шаблонов. */
export const TEMPLATE_SHEETS = {
  example: 'Пример',
  help: 'Инструкция',
} as const;

/** Что писать в колонке: формат, единицы, пример и смысл — для листа «Инструкция». */
export interface ColumnHelp {
  readonly format: string;
  readonly example: string;
  readonly description: string;
}

const HELP_HEADER: XlsxRow = [
  'Колонка',
  'Обязательная',
  'Другие названия заголовка',
  'Формат и единицы',
  'Пример',
  'Что означает',
];
/** Ширина колонок листа «Инструкция», символов. */
export const HELP_COLUMN_WIDTHS = [30, 14, 40, 44, 24, 80];
const YES = 'да';
const NO = 'нет';

/** Заголовок колонки в шаблоне: обязательная — со «*». */
export function templateHeader(column: ImportColumn): string {
  return column.required ? `${column.header}${REQUIRED_MARK}` : column.header;
}

/** Другие написания заголовка, которые парсер тоже узнаёт. */
function otherNames(column: ImportColumn): string {
  const names = [...(column.aliases ?? [])].map((name) => `«${name}»`);
  const prefixes = (column.prefixes ?? []).map(
    (prefix) => `любой, начинающийся с «${prefix}»`,
  );
  return [...names, ...prefixes, `ключ «${column.key}»`].join(', ');
}

/** Строки таблицы колонок: одна строка — одна колонка парсера, в его порядке. */
export function columnHelpRows<K extends string>(
  columns: readonly ImportColumn<K>[],
  help: Readonly<Record<K, ColumnHelp>>,
): XlsxRow[] {
  return columns.map((column) => [
    templateHeader(column),
    column.required ? YES : NO,
    otherNames(column),
    help[column.key].format,
    help[column.key].example,
    help[column.key].description,
  ]);
}

/** Строка о формате файла и пределах загрузки (XLSX_LIMITS). */
export function fileLimitsNote(): string {
  const megabytes = XLSX_LIMITS.MAX_FILE_BYTES / BYTES_PER_MEBIBYTE;
  return `Формат — только .xlsx (не .xls, .xlsb, .xlsm, .csv), до ${String(megabytes)} МБ и до ${String(XLSX_LIMITS.MAX_DATA_ROWS)} строк данных. Файл с ошибками не применяется: исправьте строки из отчёта проверки и загрузите снова.`;
}

/** Общие правила заголовка, которые соблюдает парсер. */
export const HEADER_NOTES: readonly string[] = [
  `Колонка со «${REQUIRED_MARK}» в заголовке — обязательная: без неё файл не загрузится, а пустая ячейка в ней — ошибка строки. Колонки без «${REQUIRED_MARK}» можно оставить пустыми или удалить.`,
  `Колонки узнаются по заголовку без учёта регистра, «ё» и пометки «${REQUIRED_MARK}»; порядок колонок не важен. Заголовок ищется в первых 20 строках листа.`,
  'Колонки, которых нет в таблице выше, не загружаются: их можно оставить (в отчёте они будут в списке «Игнорируются»).',
  'Загрузка берёт первый лист, где есть все обязательные колонки. Заполняйте первый лист; лист «Пример» только для образца — его можно удалить.',
  'Пустые строки и строки, где все колонки шаблона пусты (подзаголовки, «Итого»), пропускаются.',
];

/** Лист «Инструкция»: таблица колонок, затем пояснения по строке. */
export function helpSheet(
  columnRows: readonly XlsxRow[],
  notes: readonly string[],
): XlsxSheetSpec {
  return {
    name: TEMPLATE_SHEETS.help,
    rows: [HELP_HEADER, ...columnRows, [], ...notes.map((note) => [note])],
    headerRows: 1,
    columnWidths: HELP_COLUMN_WIDTHS,
  };
}
