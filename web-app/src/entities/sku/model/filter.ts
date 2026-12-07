import { ROW_STATUS } from "@pm/i18n";
import type { AppRow } from "@/shared/api/contracts/collection";

/**
 * Фильтр списка: «Все» и статусы, по которым оператору ещё нужно действовать.
 * Не больше четырёх сегментов (ограничение `Segment`, макет Main): «Актуально», «Внесено»
 * и «Проверено офисом» — завершённые строки, отдельный фильтр для них не нужен.
 */
export const SKU_FILTERS = [
  "all",
  ROW_STATUS.NOT_MARKED,
  ROW_STATUS.ATTENTION,
  ROW_STATUS.REWORK,
] as const;

export type SkuFilter = (typeof SKU_FILTERS)[number];

export const DEFAULT_SKU_FILTER: SkuFilter = "all";

export function parseSkuFilter(value: string | null): SkuFilter {
  return SKU_FILTERS.find((filter) => filter === value) ?? DEFAULT_SKU_FILTER;
}

export function matchesFilter(row: AppRow, filter: SkuFilter): boolean {
  return filter === "all" || row.status === filter;
}

/** Поиск по названию, коду SAP и EAN (без учёта регистра). */
export function matchesQuery(row: AppRow, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (needle === "") return true;
  return (
    row.sku.name.toLowerCase().includes(needle) ||
    row.sku.code.includes(needle) ||
    (row.sku.ean?.includes(needle) ?? false)
  );
}

export function filterRows(
  rows: readonly AppRow[],
  filter: SkuFilter,
  query: string,
): readonly AppRow[] {
  return rows.filter((row) => matchesFilter(row, filter) && matchesQuery(row, query));
}

/** Счётчики сегментов фильтра по всем строкам (поиск на них не влияет). */
export function countByFilter(rows: readonly AppRow[]): Record<SkuFilter, number> {
  return {
    all: rows.length,
    [ROW_STATUS.NOT_MARKED]: rows.filter((row) => row.status === ROW_STATUS.NOT_MARKED).length,
    [ROW_STATUS.ATTENTION]: rows.filter((row) => row.status === ROW_STATUS.ATTENTION).length,
    [ROW_STATUS.REWORK]: rows.filter((row) => row.status === ROW_STATUS.REWORK).length,
  };
}
