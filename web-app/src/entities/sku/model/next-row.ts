import type { AppRow, RowCategory } from "@/shared/api/contracts/collection";
import { filterRows, type SkuFilter } from "./filter";
import { isNotMarked } from "./row-state";

/** Строки в порядке показа списка: по категориям (как в ответе сервера), внутри — как пришли. */
export function orderByCategory(
  rows: readonly AppRow[],
  categories: readonly RowCategory[],
): AppRow[] {
  return categories.flatMap((category) => rows.filter((row) => row.category_id === category.id));
}

/**
 * «Следующий SKU»: первая неотмеченная строка после текущей в порядке списка с учётом фильтра и поиска,
 * затем с начала списка. Текущая строка остаётся в выборке, даже если после сохранения вышла из фильтра.
 * `null` — неотмеченных строк не осталось.
 */
export function findNextRow(
  rows: readonly AppRow[],
  categories: readonly RowCategory[],
  currentId: string,
  filter: SkuFilter,
  query: string,
): AppRow | null {
  const visible = new Set(filterRows(rows, filter, query).map((row) => row.id));
  visible.add(currentId);
  const ordered = orderByCategory(rows, categories).filter((row) => visible.has(row.id));
  const index = ordered.findIndex((row) => row.id === currentId);
  const after = ordered.slice(index + 1);
  const before = ordered.slice(0, Math.max(index, 0));
  return [...after, ...before].find((row) => row.id !== currentId && isNotMarked(row)) ?? null;
}
