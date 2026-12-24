import { NONE } from "@/entities/location";

/** Чем станет добавляемый маркет: основным, запасным или «проверяется отдельно»; `null` — регион не выбран. */
export type StoreOutcome = "primary" | "reserve" | "separate";

/**
 * Повторяет правило сервера: первый маркет региона — основной, следующие — запасные; у сети с разными ценами
 * в филиалах каждый проверяется отдельно. `takenRegions` — регионы, где основной уже есть.
 */
export function storeOutcomes(
  regionIds: readonly string[],
  takenRegions: readonly string[],
  pricesDiffer: boolean,
): (StoreOutcome | null)[] {
  const taken = new Set(takenRegions);
  return regionIds.map((regionId) => {
    if (regionId === NONE) return null;
    if (pricesDiffer) return "separate";
    if (taken.has(regionId)) return "reserve";
    taken.add(regionId);
    return "primary";
  });
}
