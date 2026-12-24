import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { NONE } from "@/entities/location";
import {
  SEARCH_MAX_LENGTH,
  type ChainKind,
  type CompetitorsQuery,
  type LocationStatus,
} from "@/shared/api";
import { COMPETITOR_PARAM } from "@/shared/config/routes";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;
export const ANY = "any";
export const PAIR_FILTERS = [ANY, "true", "false"] as const;

export interface CompetitorFilterValues {
  q: string;
  regionId: string;
  kind: ChainKind | typeof ANY;
  pair: (typeof PAIR_FILTERS)[number];
  status: LocationStatus;
}

const INITIAL: CompetitorFilterValues = {
  q: "",
  regionId: NONE,
  kind: ANY,
  pair: ANY,
  status: "active",
};

/** Сколько условий задано за кнопкой «Фильтры». */
export function hiddenFiltersCount(values: CompetitorFilterValues): number {
  return [values.kind !== ANY, values.pair !== ANY, values.status !== INITIAL.status].filter(
    Boolean,
  ).length;
}

/**
 * Фильтры экрана «Конкуренты» → параметры `GET /admin/competitors`; смена фильтра сбрасывает страницу.
 * Ссылка с другого экрана приносит начальный поиск в адресе (`?q=`).
 */
export function useCompetitorFilters() {
  const [params] = useSearchParams();
  const [filters, setFilters] = useState<CompetitorFilterValues>(() => ({
    ...INITIAL,
    q: params.get(COMPETITOR_PARAM) ?? INITIAL.q,
  }));
  const [page, setPage] = useState(1);
  const search = useDebouncedValue(filters.q.trim(), SEARCH_DEBOUNCE_MS);
  const { regionId, kind, pair, status } = filters;
  const query = useMemo<CompetitorsQuery>(
    () => ({
      page,
      page_size: PAGE_SIZE,
      status,
      ...(regionId === NONE ? {} : { region_id: regionId }),
      ...(kind === ANY ? {} : { kind }),
      ...(pair === ANY ? {} : { has_pair: pair }),
      ...(search === "" ? {} : { q: search.slice(0, SEARCH_MAX_LENGTH) }),
    }),
    [page, regionId, kind, pair, status, search],
  );
  const update = (patch: Partial<CompetitorFilterValues>) => {
    setFilters((previous) => ({ ...previous, ...patch }));
    setPage(1);
  };
  const isFiltered = filters.q !== "" || regionId !== NONE || hiddenFiltersCount(filters) > 0;
  return { filters, query, update, reset: () => update(INITIAL), setPage, isFiltered };
}
