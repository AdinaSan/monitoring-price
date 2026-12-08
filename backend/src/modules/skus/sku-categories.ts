import type { ValidationFieldError } from '../../common/dto/error-response.dto';
import { fieldError } from '../../common/errors/field-errors';
import type { DbExecutor } from '../../database/database.types';
import type {
  CategoriesRepository,
  CategoryRef,
} from '../categories/categories.repository';
import type { ParsedSkuRow } from './dto/sku-row-input.dto';
import { SkuRowErrorCode } from './sku-bulk.types';

/**
 * Категория строки загрузки справочника: по коду SAP (главнее) или по названию (выгрузка
 * и эталон Korzinka дают категорию только названием, Q-46). Категория по названию, которой
 * ещё нет в справочнике, создаётся при записи загрузки.
 */
export interface RowCategory {
  categoryId: string | null;
  /** Название новой категории (как в файле); `null` — создавать ничего не нужно. */
  newCategoryName: string | null;
}

export interface CategoryLookup {
  readonly byCode: ReadonlyMap<string, CategoryRef>;
  readonly byName: ReadonlyMap<string, CategoryRef>;
}

const WHITESPACE = /\s+/g;

/** Ключ сравнения названий: без учёта регистра и лишних пробелов. */
export function categoryNameKey(name: string): string {
  return name.trim().replace(WHITESPACE, ' ').toLocaleLowerCase('ru');
}

export async function loadCategoryLookup(
  repository: CategoriesRepository,
  rows: readonly (ParsedSkuRow | null)[],
): Promise<CategoryLookup> {
  const codes = new Set<string>();
  const names = new Set<string>();
  for (const row of rows) {
    if (row?.category_sap_code) codes.add(row.category_sap_code);
    else if (row?.category_name) names.add(categoryNameKey(row.category_name));
  }
  const [byCode, byName] = await Promise.all([
    repository.findBySapCodes([...codes]),
    repository.findByNameKeys([...names]),
  ]);
  const nameMap = new Map<string, CategoryRef>();
  for (const category of byName) {
    const key = categoryNameKey(category.nameRu);
    const known = nameMap.get(key);
    // Одноимённых может быть несколько: действующая важнее архивной.
    if (known === undefined || (known.archivedAt && !category.archivedAt)) {
      nameMap.set(key, category);
    }
  }
  return {
    byCode: new Map(
      byCode.flatMap((category) =>
        category.sapCode === null ? [] : [[category.sapCode, category]],
      ),
    ),
    byName: nameMap,
  };
}

/** Категория строки; ошибки (нет кода, архив) дописываются в `errors`. */
export function resolveRowCategory(
  row: ParsedSkuRow,
  lookup: CategoryLookup,
  errors: ValidationFieldError[],
): RowCategory {
  const none: RowCategory = { categoryId: null, newCategoryName: null };
  if (row.category_sap_code) {
    const category = lookup.byCode.get(row.category_sap_code);
    if (!category) {
      errors.push(
        fieldError(
          'category_sap_code',
          'Category with this SAP code does not exist',
          SkuRowErrorCode.CategoryNotFound,
        ),
      );
      return none;
    }
    return active(category, 'category_sap_code', errors);
  }
  if (!row.category_name) return none;
  const category = lookup.byName.get(categoryNameKey(row.category_name));
  if (!category) {
    return { categoryId: null, newCategoryName: row.category_name };
  }
  return active(category, 'category_name', errors);
}

function active(
  category: CategoryRef,
  path: string,
  errors: ValidationFieldError[],
): RowCategory {
  if (category.archivedAt !== null) {
    errors.push(
      fieldError(
        path,
        'Category is archived',
        SkuRowErrorCode.CategoryArchived,
      ),
    );
    return { categoryId: null, newCategoryName: null };
  }
  return { categoryId: category.id, newCategoryName: null };
}

/** Создаёт недостающие категории (по одной на название) в транзакции записи; ключ — `categoryNameKey`. */
export async function createCategories(
  repository: CategoriesRepository,
  names: readonly string[],
  actorId: string,
  tx: DbExecutor,
): Promise<Map<string, string>> {
  const created = new Map<string, string>();
  for (const name of names) {
    const key = categoryNameKey(name);
    if (created.has(key)) continue;
    const id = await repository.insert(
      { nameRu: name.trim().replace(WHITESPACE, ' '), updatedBy: actorId },
      tx,
    );
    created.set(key, id);
  }
  return created;
}
