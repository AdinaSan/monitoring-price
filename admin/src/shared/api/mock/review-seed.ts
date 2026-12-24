import type {
  ReviewMarketStatus,
  ReviewRow,
  ReviewRowStatus,
  RowHistoryItem,
} from "../types-review";
import { catalogSkuAt } from "./catalog-seed";
import { MOCK_NOW_ISO, seedId } from "./common";
import { mockOperatorId } from "./operators-seed";
import { photoDataUri } from "./photo-art";
import { MOCK_REGIONS } from "./seed";

/** Маркет в проверке в памяти мока (поля как у сервера, плюс кто проверял — для «четырёх глаз»). */
export interface MockReviewMarket {
  taskId: string;
  version: number;
  waveId: string;
  storeId: string;
  storeName: string;
  chainName: string;
  kind: "chain" | "bazaar";
  regionId: string;
  status: ReviewMarketStatus;
  operator: { id: string; full_name: string } | null;
  collectedAt: string | null;
  sentAt: string | null;
  sentBy: { id: string; full_name: string } | null;
  approvedAt: string | null;
  reviewerIds: Set<string>;
  rows: ReviewRow[];
  history: Map<string, RowHistoryItem[]>;
}

const K_TASK = 61;
const K_REVIEW_PHOTO = 74;
const K_ROW = 62;
const K_STORE = 64;
/** Запас номеров строк на маркет: id строк разных маркетов не пересекаются. */
const ROWS_PER_MARKET = 1000;
const TASHKENT = MOCK_REGIONS[0]?.id ?? "";
const SAMARKAND = MOCK_REGIONS[1]?.id ?? "";

/** SKU мока: место в справочнике (с 1), прошлая и текущая цена (null — не отмечено), статус, предупреждения. */
type RowSpec = readonly [number, number | null, number | null, ReviewRowStatus, boolean];

const ROWS: readonly RowSpec[] = [
  [1, 14_500, 14_900, "entered", false],
  [2, 12_000, 12_000, "actual", false],
  [3, 18_900, 32_900, "attention", true],
  [4, 6_500, 6_500, "office_checked", false],
  [5, 27_000, 129_000, "attention", true],
  [6, 12_900, 13_200, "entered", false],
  [9, 31_000, null, "not_marked", false],
  [20, 24_500, 24_500, "actual", false],
  [18, 4_790, 4_990, "entered", false],
  [22, 21_900, 23_400, "rework", false],
];

/** Недособранный большой маркет: 101 товар, из них 1 с замечанием, 22 без замечаний, 78 не отмечены. */
const UNFINISHED_TOTAL = 101;
const UNFINISHED_CLEAN = 22;
const SKU_PLACES = 60;
const BASE_PRICE = 9_000;
const PRICE_STEP = 300;
const UNFINISHED_ROWS: readonly RowSpec[] = Array.from({ length: UNFINISHED_TOTAL }, (_, index) => {
  const place = (index % SKU_PLACES) + 1;
  const previous = BASE_PRICE + index * PRICE_STEP;
  if (index === 0) return [place, previous, previous * 2, "attention", true];
  return index <= UNFINISHED_CLEAN
    ? [place, previous, previous + PRICE_STEP, "entered", false]
    : [place, previous, null, "not_marked", false];
});

/**
 * Что со строками маркета: `partial` — один SKU не отмечен, `complete` — отмечены все (Q-51),
 * `checked` — офис уже принял все строки, `unfinished` — сбор завершён с 78 неотмеченными.
 */
type RowsPlan = "partial" | "complete" | "checked" | "unfinished";

/** Маркеты: магазин, сеть, регион, статус, передан ли на утверждение, строки. */
const MARKETS: readonly [string, string, string, ReviewMarketStatus, boolean, RowsPlan][] = [
  ["Юнусабад", "Сеть Б", TASHKENT, "collected", false, "partial"],
  ["Чиланзар", "Makro", TASHKENT, "rework", false, "partial"],
  ["Сергели", "Havas", TASHKENT, "collected", true, "checked"],
  ["Мирзо-Улугбек", "Korzinka Go", TASHKENT, "in_progress", false, "partial"],
  ["Самарканд центр", "Makro", SAMARKAND, "approved", true, "checked"],
  ["Сиаб", "Сеть Б", SAMARKAND, "collected", false, "complete"],
  ["Алмазар", "Makro", TASHKENT, "collected", false, "unfinished"],
  ["Яшнабад", "Havas", TASHKENT, "collected", false, "checked"],
];

/** Насколько наша цена в моке выше прошлой цены конкурента. */
const OUR_PRICE_FACTOR = 1.04;

/** Строка, которую оператор не отметил в «неполном» маркете («Рис девзира»). */
const UNMARKED_INDEX = 6;

/** Операторы сида (`operators-seed`): ссылка с имени открывает профиль. */
const OPERATORS = [
  { id: mockOperatorId(1), full_name: "Дилноза Юсупова" },
  { id: mockOperatorId(0), full_name: "Азиз Каримов" },
  { id: mockOperatorId(2), full_name: "Шахзод Рахимов" },
];
/** Малика Турсунова (менеджер мока, `m.tursunova`): она проверяла и передала «отправленные» маркеты. */
export const MOCK_REVIEWER_ID = "0194a1b2-7c3d-7e8f-9a0b-000000000004";

/** Фото ценника отмеченной строки: одна картинка и как миниатюра, и как оригинал. */
function seedPhoto(
  market: number,
  index: number,
  price: number | null,
): ReviewRow["photos"][number] {
  const uri = photoDataUri(market + index, price);
  return { id: seedId(K_REVIEW_PHOTO, market * ROWS_PER_MARKET + index), url: uri, thumb_url: uri };
}

function row(
  market: number,
  index: number,
  [place, previous, price, status, warning]: RowSpec,
  statusOverride?: ReviewRowStatus,
): ReviewRow {
  const finalStatus = statusOverride ?? status;
  const marked = finalStatus !== "not_marked";
  return {
    id: seedId(K_ROW, market * ROWS_PER_MARKET + index),
    version: 2,
    status: finalStatus,
    sku: {
      ...catalogSkuAt(place),
      pack_qty: null,
      pack_unit: null,
    },
    category: null,
    availability: marked ? "in" : null,
    shelf_price: marked ? (price ?? previous) : null,
    regular_price: null,
    card_price: null,
    is_promo: false,
    promo_type_id: null,
    price_per_our_pack: null,
    bazaar_avg_price: null,
    analog_brand: null,
    analog_description: null,
    comment: warning ? "Ценник новый, цена выросла" : null,
    warnings: warning ? ["price_deviation"] : [],
    // Наша цена — чуть выше прошлой цены конкурента: так в примере видно сравнение.
    our_price: previous === null ? null : Math.round((previous * OUR_PRICE_FACTOR) / 10) * 10,
    previous_price: previous,
    previous_collected_at: previous === null ? null : "2026-11-25T10:00:00.000Z",
    deviation_percent:
      marked && previous !== null && price !== null
        ? Math.round(((price - previous) / previous) * 1000) / 10
        : null,
    photos: marked ? [seedPhoto(market, index, price ?? previous)] : [],
    entered_at: marked ? MOCK_NOW_ISO : null,
    reviewed_at: finalStatus === "office_checked" ? MOCK_NOW_ISO : null,
  };
}

/** Маркеты волны для проверки: строятся при первом обращении к волне. */
export function seedReviewMarkets(waveId: string, waveIndex: number): MockReviewMarket[] {
  return MARKETS.map(([store, chain, regionId, status, sent, plan], n) => {
    const market = waveIndex * 10 + n;
    const rows = (plan === "unfinished" ? UNFINISHED_ROWS : ROWS).map((spec, index) => {
      if (plan === "unfinished") return row(market, index, spec);
      if (plan === "checked") return row(market, index, spec, "office_checked");
      if (plan === "complete" && index === UNMARKED_INDEX)
        return row(market, index, spec, "actual");
      if (status !== "rework" && spec[3] === "rework") return row(market, index, spec, "entered");
      return row(market, index, spec);
    });
    return {
      taskId: seedId(K_TASK, market),
      version: 3,
      waveId,
      storeId: seedId(K_STORE, n),
      storeName: store,
      chainName: chain,
      kind: "chain",
      regionId,
      status,
      operator: OPERATORS[n % OPERATORS.length] ?? null,
      collectedAt: status === "in_progress" ? null : MOCK_NOW_ISO,
      sentAt: sent ? MOCK_NOW_ISO : null,
      sentBy: sent ? { id: MOCK_REVIEWER_ID, full_name: "Малика Турсунова" } : null,
      approvedAt: status === "approved" ? MOCK_NOW_ISO : null,
      reviewerIds: new Set(sent ? [MOCK_REVIEWER_ID] : []),
      rows,
      history: new Map(),
    };
  });
}
