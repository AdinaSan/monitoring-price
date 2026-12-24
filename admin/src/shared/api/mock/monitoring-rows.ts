import { catalogSkuAt } from "./catalog-seed";
import { seedId } from "./common";
import type {
  MockMarketStatus,
  MockPersonRef,
  MockPhoto,
  MockRow,
  MockRowStatus,
  MockRowWarning,
} from "./monitoring-types";

const K_ROW = 72;
const K_PHOTO = 73;
const PERCENT = 100;
const PRICE_ROUNDING = 100;
const WARNING_DEVIATION_PERCENT = 25;
const EXTRA_ZERO_DEVIATION_PERCENT = 200;
const FIRST_HOUR = 8;
const MINUTE_STEP = 7;
const HOUR_MINUTES = 60;
const SHELF_PHOTO_ROWS = [1, 2] as const;
const TASHKENT_OFFSET = "+05:00";

/** SKU мира мока — из справочника (место в `seedSkus`, с 1), чтобы ссылка на товар открывала его карточку. */
const SKU_PRICES: readonly (readonly [place: number, price: number])[] = [
  [1, 14_900],
  [2, 12_000],
  [3, 18_900],
  [12, 22_900],
  [6, 13_500],
  [9, 32_000],
  [17, 16_500],
  [4, 6_500],
  [20, 24_500],
  [18, 4_790],
];

export const MOCK_SKUS: readonly { id: string; code: string; name: string; price: number }[] =
  SKU_PRICES.map(([place, price]) => ({ ...catalogSkuAt(place), price }));

/** Мелкие отклонения цены по маркетам, %; крупные («Внимание») — в `SPIKES`. */
const DRIFT = [0, 2, -3, 4, 0, 6, -5, 1, 0] as const;
const DRIFT_STORE_STEP = 7;
const DRIFT_SKU_STEP = 3;

/** Крупные отклонения «маркет:SKU» → %: из них получаются строки «Внимание» дашборда. */
const SPIKES: Readonly<Record<string, number>> = {
  "0:4": 33,
  "2:5": 303,
  "4:3": -28,
  "1:2": 41,
};

/** Сегодня мока и сдвиг дня: даты строятся от первого дня волны. */
export function addDays(date: string, days: number): string {
  const moment = new Date(`${date}T00:00:00.000Z`);
  moment.setUTCDate(moment.getUTCDate() + days);
  return moment.toISOString().slice(0, 10);
}

function priceFor(storeIndex: number, skuIndex: number, base: number): number {
  const spike = SPIKES[`${String(storeIndex)}:${String(skuIndex)}`];
  const drift = DRIFT[(storeIndex * DRIFT_STORE_STEP + skuIndex * DRIFT_SKU_STEP) % DRIFT.length];
  const percent = spike ?? drift ?? 0;
  return Math.round((base * (1 + percent / PERCENT)) / PRICE_ROUNDING) * PRICE_ROUNDING;
}

function warningsFor(deviation: number): MockRowWarning[] {
  if (Math.abs(deviation) < WARNING_DEVIATION_PERCENT) return [];
  return deviation >= EXTRA_ZERO_DEVIATION_PERCENT
    ? ["price_deviation", "extra_zero"]
    : ["price_deviation"];
}

function rowStatus(
  taskStatus: MockMarketStatus,
  index: number,
  marked: boolean,
  warnings: readonly MockRowWarning[],
  equalsPrevious: boolean,
): MockRowStatus {
  if (taskStatus === "approved") return "office_checked";
  if (!marked) return "not_marked";
  if (taskStatus === "rework" && (index === 2 || index === 5)) return "rework";
  if (warnings.length > 0) return "attention";
  return equalsPrevious ? "actual" : "entered";
}

export interface RowsPlan {
  taskKey: number;
  storeIndex: number;
  status: MockMarketStatus;
  /** Сколько строк с начала отмечено (для «В работе»); у собранных и утверждённых — все. */
  marked: number;
  /** Дата первого дня волны, `YYYY-MM-DD`. */
  firstDay: string;
  /** Сколько дней сбора уже прошло (1 — только первый день). */
  daysSpan: number;
  /** Строки «В работе» отмечены сегодня (последний день). */
  today: boolean;
  operator: MockPersonRef | null;
}

/** Строки задания с ценами, предупреждениями и временем отметки; детерминированно по плану. */
export function buildRows(plan: RowsPlan): MockRow[] {
  const total = plan.status === "in_progress" ? plan.marked : MOCK_SKUS.length;
  const isOpen = plan.status === "not_started" || plan.status === "not_collected";
  return MOCK_SKUS.map((sku, index) => {
    const marked = !isOpen && index < total;
    const price = priceFor(plan.storeIndex, index, sku.price);
    const deviation = ((price - sku.price) / sku.price) * PERCENT;
    const warnings = marked ? warningsFor(deviation) : [];
    const offset = plan.today ? plan.daysSpan - 1 : (plan.storeIndex * 2 + index) % plan.daysSpan;
    const minutes = plan.storeIndex * MINUTE_STEP + index * MINUTE_STEP;
    const hour = FIRST_HOUR + index + Math.floor(minutes / HOUR_MINUTES);
    const stamp = `${addDays(plan.firstDay, offset)}T${String(hour).padStart(2, "0")}:${String(minutes % HOUR_MINUTES).padStart(2, "0")}:00${TASHKENT_OFFSET}`;
    return {
      id: seedId(K_ROW, plan.taskKey * 100 + index),
      skuId: sku.id,
      skuCode: sku.code,
      skuName: sku.name,
      status: rowStatus(plan.status, index, marked, warnings, price === sku.price),
      shelfPrice: marked ? price : null,
      regularPrice: null,
      isPromo: marked && plan.storeIndex === 1 && index === 6,
      previousPrice: sku.price,
      warnings,
      enteredAt: marked ? new Date(stamp).toISOString() : null,
      enteredBy: marked ? plan.operator : null,
    };
  });
}

/** Фото задания: каждая вторая отмеченная строка + одно фото полки на две строки. */
export function buildPhotos(taskKey: number, rows: readonly MockRow[]): MockPhoto[] {
  const operator = rows.find((row) => row.enteredBy)?.enteredBy;
  if (!operator) return [];
  const single = rows.flatMap((row, index): MockPhoto[] =>
    row.enteredAt && index % 2 === 0
      ? [
          {
            id: seedId(K_PHOTO, taskKey * 100 + index),
            rowIds: [row.id],
            takenAt: row.enteredAt,
            uploadedAt: new Date(Date.parse(row.enteredAt) + MINUTE_STEP * 1_000).toISOString(),
            operator,
            look: index + taskKey,
            price: row.shelfPrice,
          },
        ]
      : [],
  );
  const shelf = SHELF_PHOTO_ROWS.map((index) => rows[index]);
  const [first, second] = shelf;
  if (!first?.enteredAt || !second?.enteredAt) return single;
  return [
    ...single,
    {
      id: seedId(K_PHOTO, taskKey * 100 + MOCK_SKUS.length),
      rowIds: [first.id, second.id],
      takenAt: first.enteredAt,
      uploadedAt: first.enteredAt,
      operator,
      look: taskKey + 3,
      price: first.shelfPrice,
    },
  ];
}
