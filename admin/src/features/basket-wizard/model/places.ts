import type { Competitor, Region, Store } from "@/shared/api";

/** Строка выбора: у обычной сети — регион, у базара и сети с разными ценами — отдельный маркет. */
export type PlaceLine = {
  key: string;
  chainId: string;
  region: Region;
} & (
  | {
      type: "region";
      /** Куда идёт оператор: основной маркет, иначе первый; `null` — маркет не пришёл в списке. */
      store: Store | null;
      hasPrimary: boolean;
    }
  | { type: "store"; store: Store }
);

export interface PlaceGroup {
  competitor: Competitor;
  lines: readonly PlaceLine[];
  /** Маркетов у конкурента больше, чем пришло в ответе: их не показать отдельными строками. */
  hiddenStores: number;
}

const regionOf = (
  place: Pick<Store, "region_id" | `region_name_${"ru" | "uz" | "en"}`>,
): Region => ({
  id: place.region_id,
  name_ru: place.region_name_ru,
  name_uz: place.region_name_uz,
  name_en: place.region_name_en,
});

const bySeparateStores = (competitor: Competitor) =>
  competitor.kind === "bazaar" || competitor.prices_differ;

/** Регионы сети: из маркетов и, если маркетов больше, чем отдаёт сервер, из списка основных. */
function regionLines(competitor: Competitor, stores: readonly Store[]): PlaceLine[] {
  const regions = new Map<string, Region>();
  for (const place of [...stores, ...competitor.primary_regions]) {
    if (!regions.has(place.region_id)) regions.set(place.region_id, regionOf(place));
  }
  return [...regions.values()].map((region) => {
    const inRegion = stores.filter((store) => store.region_id === region.id);
    const primary = inRegion.find((store) => store.role === "primary");
    return {
      type: "region",
      key: `${competitor.id}:${region.id}`,
      chainId: competitor.id,
      region,
      store: primary ?? inRegion[0] ?? null,
      hasPrimary:
        primary !== undefined ||
        competitor.primary_regions.some((item) => item.region_id === region.id),
    };
  });
}

/** Конкуренты → что можно отметить на шаге «Где»; без действующих маркетов конкурент не показывается. */
export function placeGroups(competitors: readonly Competitor[]): PlaceGroup[] {
  return competitors.flatMap((competitor) => {
    const stores = competitor.stores.filter((store) => store.archived_at === null);
    const separate = bySeparateStores(competitor);
    const lines: PlaceLine[] = separate
      ? stores.map((store) => ({
          type: "store",
          key: store.id,
          chainId: competitor.id,
          region: regionOf(store),
          store,
        }))
      : regionLines(competitor, stores);
    if (lines.length === 0) return [];
    const hiddenStores = separate ? competitor.stores_matched - competitor.stores.length : 0;
    return [{ competitor, lines, hiddenStores }];
  });
}

/** Конкуренты без единого действующего маркета: отметить нечего, но их показываем с причиной. */
export function competitorsWithoutStores(competitors: readonly Competitor[]): Competitor[] {
  return competitors.filter((competitor) =>
    competitor.stores.every((store) => store.archived_at !== null),
  );
}

/** Регионы строк без повторов, в порядке появления. */
export function regionsOf(lines: readonly PlaceLine[]): Region[] {
  return [...new Map(lines.map((line) => [line.region.id, line.region])).values()];
}
