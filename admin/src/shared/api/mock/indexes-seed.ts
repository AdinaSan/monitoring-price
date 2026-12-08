import type { HistoryWave } from "../types";
import type { BasketsState, MockBasket } from "./baskets-state";
import { activeVersion } from "./baskets-views";
import { seedCategories, seedSkus } from "./catalog-seed";
import { seedId } from "./common";
import type { IndexItemSeed } from "./indexes-state";
import { isoWeekStart } from "./iso-week";
import { MOCK_REGIONS } from "./seed";

const K_CHAIN = 22;
const K_HISTORY = 81;
const ISO_YEAR = 2026;
/** В справочнике мока КМ есть не у всех SKU — для отчёта по КМ раскладываем SKU по 6 КМ. */
const KM_COUNT = 6;
/** Корзина без версии (First Price): SKU справочника с этого места. */
const FALLBACK_OFFSET = 44;
const FALLBACK_COUNT = 20;
const FALLBACK_PRICE = 7_900;
const FALLBACK_STEP = 1_150;
const FALLBACK_VOLUME = 2_400;
const FALLBACK_VOLUME_STEP = 530;
const FALLBACK_VOLUME_SPREAD = 7_000;

/** Конкуренты волн по корзинам (номера сетей сида: 1–4 — сети, 5–7 — базары). */
const COMPETITORS: Readonly<Record<string, readonly number[]>> = {
  KVI: [1, 2, 3, 4, 5],
  SKVI: [1, 2, 3],
  FP: [1, 2, 4, 5, 6],
};

export function competitorsOf(basketCode: string): string[] {
  return (COMPETITORS[basketCode] ?? []).map((n) => seedId(K_CHAIN, n));
}

/** Регионы маркетов собранных волн мока: Ташкент и Самарканд. */
export const COLLECTED_REGION_IDS: readonly string[] = MOCK_REGIONS.slice(0, 2).map(
  (region) => region.id,
);

function catalog() {
  const skus = seedSkus(seedCategories());
  return new Map(skus.map((sku, index) => [sku.id, { sku, km: (index % KM_COUNT) + 1 }]));
}

/** Состав корзины для индексов: активная версия, у корзины без версии — 20 SKU справочника. */
export function itemsOf(basket: MockBasket): IndexItemSeed[] {
  const byId = catalog();
  const version = activeVersion(basket);
  if (version && version.items.length > 0) {
    return version.items.flatMap((item) => {
      const found = byId.get(item.skuId);
      if (item.ourPrice === null) return [];
      return [
        {
          sku: { id: item.skuId, code: item.skuCode, name: item.skuName },
          categoryId: found?.sku.category?.id ?? null,
          km: found?.km ?? null,
          ourPrice: item.ourPrice,
          volume: item.salesVolume,
        },
      ];
    });
  }
  return [...byId.values()]
    .slice(FALLBACK_OFFSET, FALLBACK_OFFSET + FALLBACK_COUNT)
    .map(({ sku, km }, index) => ({
      sku: { id: sku.id, code: sku.code, name: sku.name },
      categoryId: sku.category?.id ?? null,
      km,
      ourPrice: FALLBACK_PRICE + (index % 7) * FALLBACK_STEP,
      volume: FALLBACK_VOLUME + ((index * FALLBACK_VOLUME_STEP) % FALLBACK_VOLUME_SPREAD),
    }));
}

/** [код корзины, недели] прошлых волн из Excel по Ташкенту — чтобы тренды не начинались с нуля. */
const HISTORY_PLAN: readonly [string, readonly number[]][] = [
  ["KVI", [40, 41, 42, 43, 44, 45, 46, 47]],
  ["SKVI", [45, 47, 49]],
  ["FP", [47, 49]],
];
const LOADED_AT = "2026-12-04T10:15:00+05:00";

const dottedDate = (iso: string) => iso.split("-").reverse().join(".");

export function seedHistoryWaves(baskets: BasketsState): HistoryWave[] {
  const tashkent = MOCK_REGIONS[0]?.id ?? "";
  let n = 0;
  return HISTORY_PLAN.flatMap(([code, weeks]) => {
    const basket = baskets.baskets.find((item) => item.code === code);
    if (!basket) return [];
    return weeks.map((number): HistoryWave => {
      n += 1;
      const start = isoWeekStart(ISO_YEAR, number);
      return {
        id: seedId(K_HISTORY, n),
        basket_id: basket.id,
        region_id: tashkent,
        iso_year: ISO_YEAR,
        number,
        starts_at: `${start}T00:00:00+05:00`,
        file_name: `${code} ${dottedDate(start)}.xlsx`,
        created_at: LOADED_AT,
      };
    });
  }).sort((a, b) => b.number - a.number);
}
