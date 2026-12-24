import type { Competitor, Operator, OurStore, Region, Store } from "@/shared/api";
import { competitorsWithoutStores, placeGroups } from "@/features/basket-wizard/model/places";
import type { Directory } from "@/features/basket-wizard/model/plan";

const regionNamed = (id: string, name: string): Region => ({
  id,
  name_ru: name,
  name_uz: name,
  name_en: name,
});

export const TASHKENT = regionNamed("r-tk", "Ташкент");
export const SAMARKAND = regionNamed("r-sa", "Самарканд");
const FERGANA = regionNamed("r-fa", "Фергана");

const place = (region: Region) => ({
  city_id: `c-${region.id}`,
  city_name_ru: region.name_ru,
  city_name_uz: region.name_uz,
  city_name_en: region.name_en,
  region_id: region.id,
  region_name_ru: region.name_ru,
  region_name_uz: region.name_uz,
  region_name_en: region.name_en,
});

function store(chainId: string, id: string, region: Region, patch: Partial<Store> = {}): Store {
  return {
    id,
    chain_id: chainId,
    chain_name: chainId,
    kind: "chain",
    ...place(region),
    name: id,
    address: null,
    our_store: null,
    role: "primary",
    reserve_mode: null,
    archived_at: null,
    baskets_count: 0,
    ...patch,
  };
}

function competitor(id: string, stores: Store[], patch: Partial<Competitor> = {}): Competitor {
  return {
    id,
    name: id,
    kind: "chain",
    prices_differ: false,
    archived_at: null,
    stores_count: stores.length,
    stores_matched: stores.length,
    stores,
    primary_regions: [],
    ...patch,
  };
}

const ourStore = (code: string, region: Region): OurStore => ({
  id: `our-${code}`,
  code,
  name: code,
  ...place(region),
  address: null,
  archived_at: null,
  paired_stores_count: 0,
  prices_count: 0,
});

const operator = (name: string, regions: Region[], allRegions = false): Operator => ({
  id: `op-${name}`,
  full_name: name,
  phone: "+998900000000",
  regions,
  all_regions: allRegions,
  language: "ru",
  status: "active",
  access: "linked",
  telegram_id: null,
  invitation: null,
  last_login_at: null,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
});

/** Обычная сеть (в Ташкенте основной и запасной, в Самарканде — без основного), сеть с разными ценами, базар, пустая сеть. */
export const COMPETITORS: readonly Competitor[] = [
  competitor("makro", [
    store("makro", "makro-reserve", TASHKENT, { role: "reserve" }),
    store("makro", "makro-main", TASHKENT),
    store("makro", "makro-sam", SAMARKAND, { role: "reserve" }),
  ]),
  competitor("havas", [store("havas", "havas-1", TASHKENT), store("havas", "havas-2", TASHKENT)], {
    prices_differ: true,
  }),
  competitor("chorsu", [store("chorsu", "chorsu-1", FERGANA, { kind: "bazaar" })], {
    kind: "bazaar",
  }),
  competitor("empty", []),
];

export const DIRECTORY: Directory = {
  groups: placeGroups(COMPETITORS),
  withoutStores: competitorsWithoutStores(COMPETITORS),
  ourStores: [ourStore("K097", TASHKENT), ourStore("K201", SAMARKAND)],
  operators: [
    operator("Азиз", [TASHKENT]),
    operator("Мадина", [SAMARKAND]),
    operator("Рано", [], true),
    operator("Тимур", [regionNamed("r-bu", "Бухара")]),
  ],
};
