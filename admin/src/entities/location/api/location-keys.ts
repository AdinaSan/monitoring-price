/** Все запросы разделов «Конкуренты», «Наши магазины» и «Регионы и города» живут под одним ключом: любая запись обновляет связанные счётчики. */
export const locationKeys = {
  all: ["locations"] as const,
  regions: (status: string) => ["locations", "regions", status] as const,
  cities: (query: object) => ["locations", "cities", query] as const,
  chains: (query: object) => ["locations", "chains", query] as const,
  competitors: (query: object) => ["locations", "competitors", query] as const,
  stores: (query: object) => ["locations", "stores", query] as const,
  store: (id: string) => ["locations", "store", id] as const,
  ourStores: (query: object) => ["locations", "our-stores", query] as const,
  ourStore: (id: string) => ["locations", "our-store", id] as const,
  priceGaps: (id: string, query: object) =>
    ["locations", "our-store", id, "price-gaps", query] as const,
  prices: (id: string, query: object) => ["locations", "our-store", id, "prices", query] as const,
};
