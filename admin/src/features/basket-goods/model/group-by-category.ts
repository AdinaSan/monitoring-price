import type { Sku } from "@/shared/api";

export interface SkuGroup {
  /** `null` — у SKU нет категории. */
  category: Sku["category"];
  skus: Sku[];
}

/** Найденные SKU по категориям в порядке первого появления. */
export function groupByCategory(skus: readonly Sku[]): SkuGroup[] {
  const groups = new Map<string | null, SkuGroup>();
  for (const sku of skus) {
    const key = sku.category?.id ?? null;
    const group = groups.get(key);
    if (group) group.skus.push(sku);
    else groups.set(key, { category: sku.category, skus: [sku] });
  }
  return [...groups.values()];
}
