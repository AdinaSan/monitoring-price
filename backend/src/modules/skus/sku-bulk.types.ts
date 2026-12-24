import type { ValidationFieldError } from '../../common/dto/error-response.dto';
import type { DbExecutor } from '../../database/database.types';
import type { ParsedSkuRow } from './dto/sku-row-input.dto';
import type { SkuSetsChange } from './sku-sets';
import type { SkuRow } from './skus.repository';

/** Что произойдёт со строкой при загрузке. */
export enum SkuRowAction {
  Create = 'create',
  Update = 'update',
  /** Данные совпадают с карточкой — запись не нужна. */
  Unchanged = 'unchanged',
  /** Есть ошибки — строка не будет записана. */
  Invalid = 'invalid',
}

/** Результат проверки одной строки; `index` — позиция во входном массиве (с нуля). */
export interface SkuRowReport {
  index: number;
  code: string;
  action: SkuRowAction;
  errors: ValidationFieldError[];
  /** Категория по названию, которой нет в справочнике: будет создана при записи; иначе `null`. */
  newCategory: string | null;
  /** Фасовки нет ни в строке, ни в карточке: без неё не пересчитать цену аналога. */
  packMissing: boolean;
  /** Наборы SKU до и после записи строки (для сводки «добавится / уйдёт»). */
  sets: SkuSetsChange;
}

export interface PreparedSkuRow {
  report: SkuRowReport;
  /** Разобранная строка; `null`, если схема её не приняла. */
  row: ParsedSkuRow | null;
  categoryId: string | null;
  /** Название категории, которую нужно создать при записи (категория по названию). */
  newCategoryName: string | null;
  /** Номер «КМ», который получит категория без кода при записи; `null` — не нужен. */
  categoryNumber: string | null;
  /** Текущая карточка с тем же кодом; `null` — новый SKU. */
  existing: SkuRow | null;
}

export interface SkuUpsertOptions {
  /**
   * `false` (по умолчанию) — при любой ошибке не записывается ничего;
   * `true` — записываются строки без ошибок, остальные попадают в отчёт.
   */
  skipInvalid?: boolean;
  /**
   * Выполнить в транзакции записи: `before` — до изменений (например, заблокировать сессию
   * загрузки; исключение откатывает всё), `after` — после (отметить сессию применённой).
   */
  transaction?: SkuWriteHooks;
}

/** Счётчики записи. */
export interface SkuWriteSummary {
  created: number;
  updated: number;
  unchanged: number;
  /** Создано категорий по названию из файла. */
  categories_created?: number;
}

export interface SkuWriteHooks {
  before?: (tx: DbExecutor) => Promise<void>;
  after?: (tx: DbExecutor, summary: SkuWriteSummary) => Promise<void>;
}

export interface SkuUpsertResult {
  /** Были ли данные записаны. */
  applied: boolean;
  created: number;
  updated: number;
  unchanged: number;
  invalid: number;
  reports: SkuRowReport[];
}

/** Коды ошибок строки (`ValidationFieldError.code`), добавляемые кроме кодов zod. */
export enum SkuRowErrorCode {
  DuplicateInFile = 'duplicate_in_file',
  CategoryNotFound = 'category_not_found',
  CategoryArchived = 'category_archived',
  SkuArchived = 'sku_archived',
  ManualSku = 'manual_sku',
}
