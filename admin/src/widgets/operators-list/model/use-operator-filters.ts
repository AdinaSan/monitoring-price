import { useMemo, useState } from "react";
import { useRegion } from "@/entities/region";
import { SEARCH_MAX_LENGTH, type OperatorAccess, type OperatorsQuery } from "@/shared/api";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";

export const FILTER_ANY = "any";
export const OPERATORS_PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;

/** Вкладки по статусу (макет Operators): «Активные» = приглашены и привязаны, «Не активировали», «Архив». */
export const OPERATOR_TABS = ["active", "awaiting", "archive"] as const;
export type OperatorTab = (typeof OPERATOR_TABS)[number];

/** Значение `status` запроса для вкладки (список через запятую — контракт API). */
export const TAB_STATUS: Record<OperatorTab, string> = {
  active: "invited,active",
  awaiting: "invited",
  archive: "disabled",
};

export interface OperatorFilterValues {
  tab: OperatorTab;
  access: OperatorAccess | typeof FILTER_ANY;
  q: string;
}

const INITIAL: OperatorFilterValues = { tab: "active", access: FILTER_ANY, q: "" };

/**
 * Фильтры и страница списка операторов. Регион берётся из шапки (`useRegion().regionId`), поиск уходит
 * на сервер с задержкой, любое изменение фильтра возвращает на первую страницу.
 */
export function useOperatorFilters() {
  const { regionId } = useRegion();
  const [filters, setFilters] = useState<OperatorFilterValues>(INITIAL);
  const [page, setPage] = useState(1);
  const debouncedQ = useDebouncedValue(filters.q.trim(), SEARCH_DEBOUNCE_MS);

  const query = useMemo<OperatorsQuery>(
    () => ({
      page,
      page_size: OPERATORS_PAGE_SIZE,
      status: TAB_STATUS[filters.tab],
      ...(filters.access === FILTER_ANY ? {} : { access: filters.access }),
      ...(regionId ? { region_id: regionId } : {}),
      ...(debouncedQ === "" ? {} : { q: debouncedQ.slice(0, SEARCH_MAX_LENGTH) }),
    }),
    [page, filters.tab, filters.access, regionId, debouncedQ],
  );

  const update = (patch: Partial<OperatorFilterValues>) => {
    setFilters((previous) => ({ ...previous, ...patch }));
    setPage(1);
  };
  const reset = () => {
    setFilters((previous) => ({ ...INITIAL, tab: previous.tab }));
    setPage(1);
  };
  const isFiltered = filters.access !== FILTER_ANY || filters.q.trim() !== "" || Boolean(regionId);

  return { filters, query, update, reset, setPage, isFiltered };
}
