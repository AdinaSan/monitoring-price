/** Все запросы корзин живут под одним ключом: любая запись обновляет связанные списки и счётчики. */
export const basketKeys = {
  all: ["baskets"] as const,
  list: (query: object) => ["baskets", "list", query] as const,
  one: (id: string) => ["baskets", "one", id] as const,
  nextWave: (id: string) => ["baskets", "next-wave", id] as const,
  nextWaves: (ids: readonly string[]) => ["baskets", "next-waves", ids] as const,
  owners: ["baskets", "owners"] as const,
  operators: (id: string) => ["baskets", "operators", id] as const,
  competitors: (id: string) => ["baskets", "competitors", id] as const,
  stores: (id: string, query: object) => ["baskets", "stores", id, query] as const,
  regionStores: (id: string) => ["baskets", "region-stores", id] as const,
  versions: (id: string, page: number) => ["baskets", "versions", id, page] as const,
  version: (id: string, versionId: string, query: object) =>
    ["baskets", "version", id, versionId, query] as const,
  compare: (id: string, from: string, to: string) => ["baskets", "compare", id, from, to] as const,
  waves: (id: string) => ["baskets", "waves", id] as const,
  composition: (id: string) => ["baskets", "composition", id] as const,
  chosenSkus: (id: string) => ["baskets", "chosen-skus", id] as const,
  compositionPreview: (source: object) => ["baskets", "composition-preview", source] as const,
};
