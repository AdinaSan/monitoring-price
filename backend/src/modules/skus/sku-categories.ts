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
 * Категория строки загрузки справочника: по коду (главнее), по названию (выгрузка и эталон
 * Korzinka дают категорию названием, Q-46) или по номеру «КМ» — это номер категории, он же
 * её код (ответ заказчика 23.12.2026). Категория по названию, которой ещё нет в справочнике,
 * создаётся при записи загрузки; номер «КМ» записывается новой категории и той, у которой кода нет.
 */
export interface RowCategory {
  categoryId: string | null;
  /** Название новой категории (как в файле); `null` — создавать ничего не нужно. */
  newCategoryName: string | null;
  /** Номер «КМ», который станет кодом категории; `null` — код уже есть, занят или номера нет. */
  categoryNumber: string | null;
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
    if (!row) continue;
    if (row.category_sap_code) codes.add(row.category_sap_code);
    else if (row.category_name) names.add(categoryNameKey(row.category_name));
    if (row.km_number != null) codes.add(String(row.km_number));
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
  const none: RowCategory = {
    categoryId: null,
    newCategoryName: null,
    categoryNumber: null,
  };
  const number = row.km_number == null ? null : String(row.km_number);
  const numberOwner = number === null ? undefined : lookup.byCode.get(number);
  const freeNumber = numberOwner === undefined ? number : null;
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
  if (!row.category_name) {
    return numberOwner && numberOwner.archivedAt === null
      ? { ...none, categoryId: numberOwner.id }
      : none;
  }
  const category = lookup.byName.get(categoryNameKey(row.category_name));
  if (!category) {
    return {
      categoryId: null,
      newCategoryName: row.category_name,
      categoryNumber: freeNumber,
    };
  }
  const found = active(category, 'category_name', errors);
  return {
    ...found,
    categoryNumber:
      found.categoryId !== null && category.sapCode === null
        ? freeNumber
        : null,
  };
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
    return { categoryId: null, newCategoryName: null, categoryNumber: null };
  }
  return {
    categoryId: category.id,
    newCategoryName: null,
    categoryNumber: null,
  };
}

/** Что записать о категориях строки: новая (по названию) или номер существующей без кода. */
export type CategoryWrite = RowCategory;

/**
 * Создаёт недостающие категории (по одной на название) и записывает номера «КМ» категориям без
 * кода — в транзакции записи. Один номер достаётся одной категории: первой в файле.
 * Возвращает id новых категорий; ключ — `categoryNameKey`.
 */
export async function writeCategories(
  repository: CategoriesRepository,
  rows: readonly CategoryWrite[],
  actorId: string,
  tx: DbExecutor,
): Promise<Map<string, string>> {
  const created = new Map<string, string>();
  const numbered = new Set<string>();
  const usedNumbers = new Set<string>();
  const takeNumber = (number: string | null): string | null => {
    if (number === null || usedNumbers.has(number)) return null;
    usedNumbers.add(number);
    return number;
  };
  for (const { categoryId, newCategoryName, categoryNumber } of rows) {
    if (newCategoryName !== null) {
      const key = categoryNameKey(newCategoryName);
      if (created.has(key)) continue;
      const id = await repository.insert(
        {
          nameRu: newCategoryName.trim().replace(WHITESPACE, ' '),
          sapCode: takeNumber(categoryNumber),
          updatedBy: actorId,
        },
        tx,
      );
      created.set(key, id);
    } else if (categoryId !== null && !numbered.has(categoryId)) {
      const sapCode = takeNumber(categoryNumber);
      if (sapCode === null) continue;
      numbered.add(categoryId);
      await repository.update(categoryId, { sapCode, updatedBy: actorId }, tx);
    }
  }
  return created;
}
