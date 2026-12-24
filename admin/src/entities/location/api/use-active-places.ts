import { useQuery } from "@tanstack/react-query";
import { adminApi } from "@/shared/api";
import { FULL_PAGE_SIZE, loadPages } from "@/shared/lib/load-pages";
import { locationKeys } from "./location-keys";

const ACTIVE = { status: "active", page_size: FULL_PAGE_SIZE } as const;

/**
 * Справочник правят в соседней вкладке («Конкуренты», «Наши магазины»), не бросая форму:
 * при возвращении список обновляется.
 */
const FRESH_ON_RETURN = { refetchOnWindowFocus: "always" } as const;

/** Все действующие конкуренты с маркетами — для выбора в мастере корзины. */
export function useActiveCompetitors() {
  return useQuery({
    queryKey: locationKeys.competitors({ ...ACTIVE, page: "all" }),
    queryFn: () => loadPages((page) => adminApi.listCompetitors({ ...ACTIVE, page })),
    ...FRESH_ON_RETURN,
  });
}

/** Все действующие наши магазины — для выбора опорных. */
export function useActiveOurStores() {
  return useQuery({
    queryKey: locationKeys.ourStores({ ...ACTIVE, page: "all" }),
    queryFn: () => loadPages((page) => adminApi.listOurStores({ ...ACTIVE, page })),
    ...FRESH_ON_RETURN,
  });
}
