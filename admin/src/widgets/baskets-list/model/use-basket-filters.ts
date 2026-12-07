import { useMemo, useState } from "react";
import { SEARCH_MAX_LENGTH, type ArchiveFilter, type BasketsQuery } from "@/shared/api";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;

export interface BasketFilterValues {
  q: string;
  archive: ArchiveFilter;
}

const INITIAL: BasketFilterValues = { q: "", archive: "active" };

/** Поиск, архив и страница списка корзин → параметры `GET /admin/baskets`; смена фильтра сбрасывает страницу. */
export function useBasketFilters() {
  const [filters, setFilters] = useState<BasketFilterValues>(INITIAL);
  const [page, setPage] = useState(1);
  const debouncedQ = useDebouncedValue(filters.q.trim(), SEARCH_DEBOUNCE_MS);
  const query = useMemo<BasketsQuery>(
    () => ({
      page,
      page_size: PAGE_SIZE,
      archive: filters.archive,
      ...(debouncedQ === "" ? {} : { q: debouncedQ.slice(0, SEARCH_MAX_LENGTH) }),
    }),
    [page, filters.archive, debouncedQ],
  );
  const update = (patch: Partial<BasketFilterValues>) => {
    setFilters((previous) => ({ ...previous, ...patch }));
    setPage(1);
  };
  const reset = () => {
    setFilters(INITIAL);
    setPage(1);
  };
  const isFiltered = filters.q !== "" || filters.archive !== INITIAL.archive;
  return { filters, query, update, reset, setPage, isFiltered };
}
