import { PAGINATION } from '../../common/constants/pagination.constants';
import { MS_PER_HOUR } from '../../common/time/clock';

/** Сколько живёт непримененная сессия загрузки и её отчёт по строкам (24 ч). */
export const IMPORT_SESSION_TTL_MS = 24 * MS_PER_HOUR;

/** Сколько первых строк листа просматриваем в поисках строки заголовка. */
export const HEADER_SCAN_ROWS = 20;

/** Строк отчёта в одном INSERT. */
export const IMPORT_ROWS_CHUNK_SIZE = 500;

/** Имя поля multipart с файлом. */
export const IMPORT_FILE_FIELD = 'file';

/** Предел текстовых полей формы загрузки (кроме файла). */
export const IMPORT_FORM_LIMITS = { fields: 10, fieldSizeBytes: 1024 } as const;

/** «Нет значения» в Excel: ошибка #N/A (в русском Excel видна как #Н/Д). */
export const NOT_AVAILABLE_MARKERS: readonly string[] = ['#N/A', '#Н/Д'];

/** Прочие ошибки формул Excel — значения в ячейке нет. */
export const FORMULA_ERROR_MARKERS: readonly string[] = [
  '#NULL!',
  '#DIV/0!',
  '#VALUE!',
  '#REF!',
  '#NAME?',
  '#NUM!',
  '#SPILL!',
  '#CALC!',
  '#GETTING_DATA',
];

/** Заглушка «акции нет» в колонке срока РМ (шаблон upd.xlsx): сохраняется как null. */
export const NO_PROMO_SENTINEL_DATE = '9999-12-31';

/** Допустимые годы в датах файла. */
export const IMPORT_DATE_YEARS = { min: 2000, max: 9999 } as const;

/** Начало отсчёта дат Excel (система 1900, с учётом ошибки 1900-02-29). */
export const EXCEL_EPOCH_UTC_MS = Date.UTC(1899, 11, 30);
/** Последний серийный номер даты Excel (31.12.9999). */
export const EXCEL_MAX_SERIAL_DATE = 2_958_465;

/** Страница отчёта в ответе загрузки и применения. */
export const IMPORT_FIRST_PAGE = {
  page: PAGINATION.FIRST_PAGE,
  page_size: PAGINATION.DEFAULT_PAGE_SIZE,
} as const;
