import { useMemo, useState } from "react";
import { NONE } from "@/entities/location";
import type { ChainKind, LocationStatus, StoresQuery } from "@/shared/api";
import { SEARCH_MAX_LENGTH } from "@/shared/api";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";

export const STORES_PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;
export const ANY = "any";

export interface StoreFilterValues {
  q: string;
  regionId: string;
  cityId: string;
  kind: ChainKind | typeof ANY;
  pair: "true" | "false" | typeof ANY;
  status: LocationStatus;
}

const INITIAL: StoreFilterValues = {
  q: "",
  regionId: NONE,
  cityId: NONE,
  kind: ANY,
  pair: ANY,
  status: "active",
};

/** Фильтры маркетов конкурентов → параметры `GET /admin/stores`; смена фильтра сбрасывает страницу. */
export function useStoreFilters() {
  const [filters, setFilters] = useState<StoreFilterValues>(INITIAL);
  const [page, setPage] = useState(1);
  const debouncedQ = useDebouncedValue(filters.q.trim(), SEARCH_DEBOUNCE_MS);
  const query = useMemo<StoresQuery>(
    () => ({
      page,
      page_size: STORES_PAGE_SIZE,
      status: filters.status,
      ...(filters.regionId === NONE ? {} : { region_id: filters.regionId }),
      ...(filters.cityId === NONE ? {} : { city_id: filters.cityId }),
      ...(filters.kind === ANY ? {} : { kind: filters.kind }),
      ...(filters.pair === ANY ? {} : { has_pair: filters.pair }),
      ...(debouncedQ === "" ? {} : { q: debouncedQ.slice(0, SEARCH_MAX_LENGTH) }),
    }),
    [page, filters, debouncedQ],
  );
  const update = (patch: Partial<StoreFilterValues>) => {
    setFilters((previous) => ({ ...previous, ...patch }));
    setPage(1);
  };
  const reset = () => {
    setFilters(INITIAL);
    setPage(1);
  };
  return {
    filters,
    query,
    update,
    reset,
    setPage,
    isFiltered: JSON.stringify(filters) !== JSON.stringify(INITIAL),
  };
}
