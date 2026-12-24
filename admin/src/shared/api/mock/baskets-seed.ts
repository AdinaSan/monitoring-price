import type { BasketSchedule, BasketVersion, Wave } from "../types";
import { seedCategories, seedSkus } from "./catalog-seed";
import { MOCK_NOW_ISO, seedId } from "./common";
import { mockOperatorId } from "./operators-seed";
import { MOCK_REGIONS } from "./seed";
import { MOCK_BASKET_REFS } from "./locations-seed";
import type { BasketsState, MockBasket, MockVersion, MockVersionItem } from "./baskets-state";

const K_VERSION = 32;
const K_ITEM = 33;
const K_WAVE = 34;
const BASE_PRICE = 9_900;
const PRICE_STEP = 1_300;
const VOLUME_STEP = 410;
const PROMO_EVERY = 5;
const PROMO_UNTIL = "2026-12-31";
const OWNER = { id: seedId(1, 1), full_name: "Рустам Саидов" };

/** Операторы KVI: Азиз Каримов (Ташкент) и Мадина Хасанова (Самарканд). */
const KVI_OPERATORS = [mockOperatorId(0), mockOperatorId(5)];

const SCHEDULE_UPDATED = "2026-11-20T08:00:00.000Z";

function schedule(
  frequency: BasketSchedule["frequency"],
  weekday: number,
  days: number,
  active = true,
): BasketSchedule {
  return {
    frequency,
    start_date: null,
    end_date: null,
    start_weekday: weekday,
    collection_days: days,
    collection_days_default: days,
    is_active: active,
    updated_at: SCHEDULE_UPDATED,
  };
}

function items(
  basketN: number,
  versionN: number,
  count: number,
  offset: number,
): MockVersionItem[] {
  const skus = seedSkus(seedCategories());
  return skus.slice(offset, offset + count).map((sku, index) => {
    const price = BASE_PRICE + (index % 9) * PRICE_STEP + versionN * 100;
    const promo = index % PROMO_EVERY === 0;
    return {
      id: seedId(K_ITEM, basketN * 10_000 + versionN * 100 + index),
      skuId: sku.id,
      skuCode: sku.code,
      skuName: sku.name,
      ourPrice: price,
      ourRegularPrice: promo ? price + PRICE_STEP : price,
      ourPromoUntil: promo ? PROMO_UNTIL : null,
      salesVolume: 1_200 + ((index * VOLUME_STEP) % 9_000),
      purchasePrice: Math.round(price * 0.78),
    };
  });
}

const month = (value: number) => String(value).padStart(2, "0");

function version(
  basketN: number,
  n: number,
  status: BasketVersion["status"],
  list: MockVersionItem[],
): MockVersion {
  const id = seedId(K_VERSION, basketN * 100 + n);
  return {
    items: list,
    version: {
      id,
      basket_id: seedId(31, basketN),
      version: n,
      status,
      valid_from: `2026-${month(8 + n)}-01`,
      sales_period_from: `2026-${month(6 + n)}-01`,
      sales_period_to: `2026-${month(6 + n)}-28`,
      items_count: list.length,
      sales_volume_total: list.reduce((sum, item) => sum + item.salesVolume, 0),
      source_file_name: `kvi_tashkent_v${n}.xlsx`,
      import_id: null,
      created_at: MOCK_NOW_ISO,
      created_by: OWNER,
      activated_at: status === "draft" ? null : MOCK_NOW_ISO,
      activated_by: status === "draft" ? null : OWNER,
    },
  };
}

/** Старт и срок сбора волн сида по номеру ISO-недели. */
const WAVE_DATES: Readonly<Record<number, readonly [string, string]>> = {
  48: ["2026-11-23", "2026-11-26"],
  49: ["2026-11-30", "2026-12-03"],
};

function wave(basketN: number, number: number, status: Wave["status"], versionN: number): Wave {
  const ref = MOCK_BASKET_REFS[basketN - 1] ?? MOCK_BASKET_REFS[0];
  const total = 24;
  const approved = status === "closed" ? 20 : 9;
  return {
    id: seedId(K_WAVE, basketN * 100 + number),
    basket: { id: ref?.id ?? "", code: ref?.code ?? "", name: ref?.name ?? "" },
    basket_version: { id: seedId(K_VERSION, basketN * 100 + versionN), version: versionN },
    iso_year: 2026,
    number,
    starts_at: `${WAVE_DATES[number]?.[0] ?? "2026-11-30"}T00:00:00+05:00`,
    ends_at: `${WAVE_DATES[number]?.[1] ?? "2026-12-03"}T00:00:00+05:00`,
    weights_frozen_at: MOCK_NOW_ISO,
    status,
    close_reason: status === "closed" ? "deadline" : null,
    closed_at: status === "closed" ? MOCK_NOW_ISO : null,
    closed_by: null,
    counts: {
      total,
      not_started: status === "closed" ? 2 : 6,
      in_progress: status === "closed" ? 0 : 5,
      collected: status === "closed" ? 2 : 4,
      rework: 0,
      approved,
      not_collected: status === "closed" ? 2 : 0,
    },
    unapproved: total - approved,
  };
}

function basket(
  n: number,
  code: string,
  name: string,
  parts: Partial<MockBasket> & Pick<MockBasket, "versions" | "schedule">,
): MockBasket {
  return {
    id: seedId(31, n),
    code,
    name,
    description: null,
    owner: OWNER,
    operatorIds: [],
    competitorChainIds: [],
    storeIds: [],
    waves: [],
    archivedAt: null,
    createdAt: MOCK_NOW_ISO,
    updatedAt: MOCK_NOW_ISO,
    ...parts,
  };
}

/** Корзины мока: KVI (еженедельно, 3 версии), SKVI (раз в 2 недели), First Price (без расписания), архивная. */
export function seedBaskets(): BasketsState {
  const chains = [1, 2, 3, 4].map((n) => seedId(22, n));
  const stores = [1, 2, 3, 4, 6, 7].map((n) => seedId(23, n));
  return {
    imports: [],
    storePins: new Map(),
    regionStores: [
      { basketId: seedId(31, 1), regionId: MOCK_REGIONS[1]?.id ?? "", ourStoreId: seedId(24, 3) },
    ],
    baskets: [
      basket(1, "KVI", "KVI — ключевые товары", {
        description: "Ключевые товары для индекса цен по Ташкенту и областям.",
        schedule: schedule("week", 1, 3),
        operatorIds: KVI_OPERATORS,
        competitorChainIds: chains.slice(0, 3),
        storeIds: stores,
        versions: [
          version(1, 3, "active", items(1, 3, 24, 0)),
          version(1, 2, "superseded", items(1, 2, 22, 2)),
          version(1, 1, "superseded", items(1, 1, 20, 4)),
        ],
        waves: [wave(1, 49, "active", 3), wave(1, 48, "closed", 2)],
      }),
      basket(2, "SKVI", "SKVI — расширенный набор", {
        schedule: schedule("two_weeks", 2, 5),
        competitorChainIds: chains.slice(0, 2),
        storeIds: stores.slice(0, 3),
        versions: [version(2, 1, "active", items(2, 1, 30, 10))],
      }),
      basket(3, "FP", "First Price", {
        schedule: null,
        versions: [],
      }),
      basket(4, "OLD", "Старая корзина (архив)", {
        schedule: schedule("month", 1, 7, false),
        versions: [version(4, 1, "active", items(4, 1, 12, 0))],
        archivedAt: MOCK_NOW_ISO,
      }),
    ],
  };
}
