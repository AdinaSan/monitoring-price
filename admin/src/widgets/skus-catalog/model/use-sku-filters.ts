import { useMemo, useState } from "react";
import { ANY_SET, type SkuSetFilterValue } from "@/entities/catalog";
import type { ArchiveFilter, ProductGroup, SkuSource, SkusQuery } from "@/shared/api";
import { SEARCH_MAX_LENGTH } from "@/shared/api";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";

export const SKU_PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;

/** «Любой» в фильтрах-списках: `ResponsiveSelect` работает со строками. */
export const ANY = "any";

/** Порядок сортировки одним значением списка: «поле:направление». */
export const SKU_SORTS = ["name:asc", "name:desc", "code:asc", "updated_at:desc"] as const;
export type SkuSort = (typeof SKU_SORTS)[number];
export const DEFAULT_SKU_SORT: SkuSort = "name:asc";

export interface SkuFilterValues {
  q: string;
  categoryId: string;
  group: ProductGroup | typeof ANY;
  source: SkuSource | typeof ANY;
  set: SkuSetFilterValue;
  noEan: boolean;
  /** Только SKU, состоящие хотя бы в одной действующей корзине. */
  inBaskets: boolean;
  archive: ArchiveFilter;
  sort: SkuSort;
}

export const INITIAL_SKU_FILTERS: SkuFilterValues = {
  q: "",
  categoryId: ANY,
  group: ANY,
  source: ANY,
  set: ANY_SET,
  noEan: false,
  inBaskets: false,
  archive: "active",
  sort: DEFAULT_SKU_SORT,
};

function parseSort(sort: SkuSort): Pick<SkusQuery, "sort" | "order"> {
  const [field, order] = sort.split(":");
  const known = field === "name" || field === "code" || field === "updated_at";
  return {
    sort: known ? field : "name",
    order: order === "desc" ? "desc" : "asc",
  };
}

/** Фильтры, сортировка и страница каталога SKU → параметры `GET /admin/skus`; смена фильтра сбрасывает страницу. */
export function useSkuFilters() {
  const [filters, setFilters] = useState<SkuFilterValues>(INITIAL_SKU_FILTERS);
  const [page, setPage] = useState(1);
  const debouncedQ = useDebouncedValue(filters.q.trim(), SEARCH_DEBOUNCE_MS);

  const query = useMemo<SkusQuery>(
    () => ({
      page,
      page_size: SKU_PAGE_SIZE,
      archive: filters.archive,
      ...parseSort(filters.sort),
      ...(filters.categoryId === ANY ? {} : { category_id: filters.categoryId }),
      ...(filters.group === ANY ? {} : { product_group: filters.group }),
      ...(filters.source === ANY ? {} : { source: filters.source }),
      ...(filters.set === ANY_SET ? {} : { set: filters.set }),
      ...(filters.noEan ? { has_ean: "false" } : {}),
      ...(filters.inBaskets ? { in_baskets: "true" } : {}),
      ...(debouncedQ === "" ? {} : { q: debouncedQ.slice(0, SEARCH_MAX_LENGTH) }),
    }),
    [page, filters, debouncedQ],
  );

  const update = (patch: Partial<SkuFilterValues>) => {
    setFilters((previous) => ({ ...previous, ...patch }));
    setPage(1);
  };
  const reset = () => {
    setFilters(INITIAL_SKU_FILTERS);
    setPage(1);
  };
  const isFiltered =
    JSON.stringify({ ...filters, sort: 0 }) !== JSON.stringify({ ...INITIAL_SKU_FILTERS, sort: 0 });

  return { filters, query, update, reset, setPage, isFiltered };
}
