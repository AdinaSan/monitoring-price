import type { Chain, Competitor, CompetitorPrimaryRegion, Store } from "@/shared/api";

/** Что такое маркет простыми словами: сюда идёт оператор, запасной или проверяется отдельно. */
export type StorePurpose = "primary" | "reserve" | "reserve_full" | "separate";

export function storePurpose(
  chain: Pick<Chain, "prices_differ">,
  store: Pick<Store, "role" | "reserve_mode">,
): StorePurpose {
  if (chain.prices_differ) return "separate";
  if (store.role === "primary") return "primary";
  return store.reserve_mode === "full" ? "reserve_full" : "reserve";
}

/**
 * Регионы, где у сети без «разных цен» несколько основных маркетов — данные, внесённые до правила
 * «один основной в регионе». Сами не исправляем: выбирает офис.
 */
export function conflictRegions(
  competitor: Pick<Competitor, "kind" | "prices_differ" | "primary_regions">,
): CompetitorPrimaryRegion[] {
  if (competitor.kind !== "chain" || competitor.prices_differ) return [];
  return competitor.primary_regions.filter((region) => region.stores_count > 1);
}

/** Можно ли сделать маркет основным: он запасной или спорит за место с другими основными. */
export function canMakePrimary(competitor: Competitor, store: Store): boolean {
  if (competitor.prices_differ || store.archived_at !== null) return false;
  return (
    store.role === "reserve" ||
    conflictRegions(competitor).some((region) => region.region_id === store.region_id)
  );
}
