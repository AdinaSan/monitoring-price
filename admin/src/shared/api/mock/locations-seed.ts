import type {
  BoundBasket,
  ChainKind,
  OurStorePrice,
  OurStorePriceGap,
  RegionAdmin,
} from "../types";
import type { ChainRow, CityRow, LocationState, OurStoreRow, StoreRow } from "./locations-state";
import { MOCK_NOW_ISO, seedId } from "./common";
import { MOCK_REGIONS } from "./seed";

const K_CITY = 21;
const K_CHAIN = 22;
const K_STORE = 23;
const K_OUR = 24;
const K_PRICE = 25;

const [TASHKENT, SAMARKAND, FERGANA] = MOCK_REGIONS;

const REGION_CODES = ["UZ-TK", "UZ-SA", "UZ-FA", "UZ-TO", "UZ-AN", "UZ-BU", "UZ-NG", "UZ-QR"];

/** Базовый список корзин, к которым привязаны маркеты (детально корзины — экран AD-2.01). */
export const MOCK_BASKET_REFS: readonly BoundBasket[] = [
  {
    id: seedId(31, 1),
    code: "KVI",
    name: "KVI",
    current_wave: {
      id: seedId(33, 1),
      iso_year: 2026,
      number: 50,
      status: "active",
      starts_at: "2026-12-06T19:00:00.000Z",
      ends_at: "2026-12-09T19:00:00.000Z",
      task_status: "in_progress",
    },
  },
  {
    id: seedId(31, 2),
    code: "SKVI",
    name: "SKVI",
    current_wave: {
      id: seedId(33, 2),
      iso_year: 2026,
      number: 49,
      status: "closed",
      starts_at: "2026-11-29T19:00:00.000Z",
      ends_at: "2026-12-02T19:00:00.000Z",
      task_status: "approved",
    },
  },
  { id: seedId(31, 3), code: "FP", name: "First Price", current_wave: null },
];

const CITY_ROWS: readonly [string, string, string, string][] = [
  [TASHKENT?.id ?? "", "Ташкент", "Toşkent", "Tashkent"],
  [SAMARKAND?.id ?? "", "Самарканд", "Samarqand", "Samarkand"],
  [SAMARKAND?.id ?? "", "Каттакурган", "Kattaqörğon", "Kattakurgan"],
  [FERGANA?.id ?? "", "Фергана", "Farğona", "Fergana"],
  [FERGANA?.id ?? "", "Коканд", "Qöqon", "Kokand"],
];

const CHAIN_ROWS: readonly [string, ChainKind][] = [
  ["Сеть А", "chain"],
  ["Сеть Б", "chain"],
  ["Сеть В", "chain"],
  ["Сеть Г", "chain"],
  ["Базар Чорсу", "bazaar"],
  ["Сиаб базар", "bazaar"],
  ["Базар Фергана", "bazaar"],
];

/** [сеть, город, название, адрес, код нашего магазина пары] */
const STORE_ROWS: readonly [number, number, string, string, string | null][] = [
  [1, 1, "Сеть А · Чиланзар", "ул. Бунёдкор, 12", "K097"],
  [2, 1, "Сеть Б · Юнусабад", "пр. Амира Темура, 88", "K112"],
  [3, 1, "Сеть В · Сергели", "ул. Янги Сергели, 4", null],
  [4, 1, "Сеть Г · Мирзо-Улугбек", "ул. Мустакиллик, 31", null],
  [5, 1, "Базар Чорсу", "Старый город, Чорсу", "K097"],
  [1, 2, "Сеть А · Самарканд", "ул. Регистан, 7", "K201"],
  [2, 2, "Сеть Б · Самарканд", "ул. Университетский бульвар, 15", "K201"],
  [6, 2, "Сиаб базар", "ул. Тамерлана, 1", "K201"],
  [1, 3, "Сеть А · Каттакурган", "ул. Мирзо-Улугбека, 20", null],
  [1, 4, "Сеть А · Фергана", "ул. Мустакиллик, 45", "K305"],
  [7, 4, "Базар Фергана", "ул. Навои, 3", null],
  [3, 5, "Сеть В · Коканд", "ул. Туркистон, 9", null],
];

const RESERVE_STORE_NAME = "Сеть А · Каттакурган";

const OUR_ROWS: readonly [string, string, number, string][] = [
  ["K097", "Korzinka Чиланзар", 1, "ул. Бунёдкор, 20"],
  ["K112", "Korzinka Юнусабад", 1, "пр. Амира Темура, 100"],
  ["K201", "Korzinka Самарканд Центр", 2, "ул. Регистан, 30"],
  ["K305", "Korzinka Фергана", 4, "ул. Мустакиллик, 50"],
];

const PRICE_ITEMS: readonly [string, string, number, number][] = [
  ["100007", "Молоко 3,2% 1 л", 12_900, 12_900],
  ["100014", "Кефир 2,5% 900 мл", 11_500, 12_900],
  ["100021", "Сметана 20% 400 г", 17_900, 17_900],
  ["100042", "Сахар-песок 1 кг", 13_500, 13_500],
  ["100049", "Мука пшеничная в/с 2 кг", 21_000, 24_000],
  ["100077", "Гречка ядрица 800 г", 19_900, 19_900],
  ["100084", "Масло подсолнечное 1 л", 24_900, 24_900],
  ["100091", "Яйца куриные С1 10 шт", 16_000, 16_000],
];

/** Позиции без цены у каждого нашего магазина: их можно создать (экран «Наши магазины», вкладка «Без цены»). */
const GAP_ITEMS: readonly [string, string][] = [
  ["100105", "Рис шлифованный 1 кг"],
  ["100112", "Макароны спагетти 400 г"],
  ["100119", "Чай чёрный 100 пакетиков"],
];
const GAP_ID_OFFSET = 50;

function gapRows(ourStoreN: number): OurStorePriceGap[] {
  return GAP_ITEMS.map(([sku, name], index) => {
    const basket = MOCK_BASKET_REFS[index % MOCK_BASKET_REFS.length] ?? MOCK_BASKET_REFS[0];
    return {
      basket_item_id: seedId(K_PRICE, ourStoreN * 100 + GAP_ID_OFFSET + index),
      sku_id: seedId(12, GAP_ID_OFFSET + index),
      sku_code: sku,
      sku_name: name,
      basket_id: basket?.id ?? "",
      basket_code: basket?.code ?? "",
      basket_name: basket?.name ?? "",
      version_id: seedId(32, 1),
      version: 3,
      version_status: "active",
      our_promo_until: null,
    };
  });
}

function priceRows(ourStoreN: number): OurStorePrice[] {
  return PRICE_ITEMS.map(([sku, name, price, regular], index) => {
    const basket = MOCK_BASKET_REFS[index % MOCK_BASKET_REFS.length] ?? MOCK_BASKET_REFS[0];
    return {
      basket_item_id: seedId(K_PRICE, ourStoreN * 100 + index),
      sku_id: seedId(12, index + 1),
      sku_code: sku,
      sku_name: name,
      basket_id: basket?.id ?? "",
      basket_code: basket?.code ?? "",
      basket_name: basket?.name ?? "",
      version_id: seedId(32, 1),
      version: 3,
      version_status: "active",
      price,
      regular_price: regular,
      is_promo: regular > price,
      our_promo_until: regular > price ? "2026-12-31" : null,
      updated_at: MOCK_NOW_ISO,
    };
  });
}

export function seedLocations(): LocationState {
  const cities: CityRow[] = CITY_ROWS.map(([regionId, ru, uz, en], index) => ({
    id: seedId(K_CITY, index + 1),
    regionId,
    nameRu: ru,
    nameUz: uz,
    nameEn: en,
    archivedAt: null,
  }));
  const chains: ChainRow[] = CHAIN_ROWS.map(([name, kind], index) => ({
    id: seedId(K_CHAIN, index + 1),
    name,
    kind,
    pricesDiffer: false,
    archivedAt: null,
  }));
  const ourStores: OurStoreRow[] = OUR_ROWS.map(([code, name, city, address], index) => ({
    id: seedId(K_OUR, index + 1),
    code,
    name,
    cityId: seedId(K_CITY, city),
    address,
    archivedAt: null,
  }));
  const stores: StoreRow[] = STORE_ROWS.map(([chain, city, name, address, pair], index) => ({
    id: seedId(K_STORE, index + 1),
    chainId: seedId(K_CHAIN, chain),
    cityId: seedId(K_CITY, city),
    name,
    address,
    ourStoreId: ourStores.find((item) => item.code === pair)?.id ?? null,
    role: "primary",
    reserveMode: null,
    archivedAt: null,
  }));
  // «Сеть А · Каттакурган» — второй маркет сети А в Самаркандской области: резервный, добирает недостающие SKU.
  const reserve = stores.find((item) => item.name === RESERVE_STORE_NAME);
  if (reserve) Object.assign(reserve, { role: "reserve", reserveMode: "missing_only" });
  const regions: RegionAdmin[] = MOCK_REGIONS.map((region, index) => ({
    id: region.id,
    code: REGION_CODES[index] ?? `UZ-${index}`,
    name_ru: region.name_ru,
    name_uz: region.name_uz,
    name_en: region.name_en,
    sort_order: index,
    archived_at: null,
    stores_count: 0,
    cities_count: 0,
    our_stores_count: 0,
  }));
  const prices = new Map(ourStores.map((item, index) => [item.id, priceRows(index + 1)]));
  const gaps = new Map(ourStores.map((item, index) => [item.id, gapRows(index + 1)]));
  return { regions, cities, chains, stores, ourStores, prices, gaps };
}
