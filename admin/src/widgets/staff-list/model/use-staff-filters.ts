import { useMemo, useState } from "react";
import type { AdminRole, UserStatus, UsersQuery } from "@/shared/api";
import { SEARCH_MAX_LENGTH } from "@/shared/api";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";

/** Значение фильтра «любое» (в `ResponsiveSelect` значение — всегда строка). */
export const FILTER_ANY = "any";
export const STAFF_PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;

export interface StaffFilterValues {
  q: string;
  role: AdminRole | typeof FILTER_ANY;
  status: UserStatus | typeof FILTER_ANY;
  /** Id региона или `any`. Фильтр страницы независим от региона в шапке: сотрудники — сквозной справочник. */
  region: string;
}

const INITIAL: StaffFilterValues = {
  q: "",
  role: FILTER_ANY,
  status: FILTER_ANY,
  region: FILTER_ANY,
};

/** Фильтры и страница списка сотрудников; поиск уходит на сервер с задержкой, смена фильтра сбрасывает страницу. */
export function useStaffFilters() {
  const [filters, setFilters] = useState<StaffFilterValues>(INITIAL);
  const [page, setPage] = useState(1);
  const debouncedQ = useDebouncedValue(filters.q.trim(), SEARCH_DEBOUNCE_MS);

  const query = useMemo<UsersQuery>(
    () => ({
      page,
      page_size: STAFF_PAGE_SIZE,
      ...(filters.role === FILTER_ANY ? {} : { role: filters.role }),
      ...(filters.status === FILTER_ANY ? {} : { status: filters.status }),
      ...(filters.region === FILTER_ANY ? {} : { region_id: filters.region }),
      ...(debouncedQ === "" ? {} : { q: debouncedQ.slice(0, SEARCH_MAX_LENGTH) }),
    }),
    [page, filters.role, filters.status, filters.region, debouncedQ],
  );

  const update = (patch: Partial<StaffFilterValues>) => {
    setFilters((previous) => ({ ...previous, ...patch }));
    setPage(1);
  };
  const reset = () => {
    setFilters(INITIAL);
    setPage(1);
  };
  const isFiltered = JSON.stringify(filters) !== JSON.stringify(INITIAL);

  return { filters, query, page, setPage, update, reset, isFiltered };
}
