import type { Metric, MetricFormat, MetricLevel, MetricName } from "../types";

/** Запись метрики в памяти мока: значения по умолчанию лежат рядом с текущими. */
export interface MockMetric {
  code: string;
  name: MetricName;
  formula: string;
  format: MetricFormat;
  decimals: number;
  level: MetricLevel;
  isStandard: boolean;
  version: number;
  updatedAt: string | null;
}

type StandardRow = readonly [
  code: string,
  ru: string,
  uz: string,
  en: string,
  formula: string,
  format: MetricFormat,
  decimals: number,
  level: MetricLevel,
];

const diff = (condition: string) =>
  `AVERAGE(competitor_price / our_price - 1, AND(found, ${condition}))`;

/** Стандартные метрики ТЗ (Q-41, Q-45, Q-48) в порядке экрана — как `backend/.../standard-metrics.ts`. */
const STANDARD_ROWS: readonly StandardRow[] = [
  [
    "pi",
    "Прайс-индекс (PI)",
    "Narx indeksi (PI)",
    "Price index (PI)",
    "SUM(our_price * sales_qty, found) / SUM(competitor_price * sales_qty, found)",
    "number",
    2,
    "competitor",
  ],
  [
    "market_median",
    "Медиана рынка",
    "Bozor medianasi",
    "Market median",
    "IF(COUNT(found) >= 3, MEDIAN(competitor_price, found), NA())",
    "sum",
    0,
    "sku",
  ],
  [
    "pi_median",
    "PI к медиане рынка",
    "Bozor medianasiga nisbatan PI",
    "PI to market median",
    "SUM(our_price * sales_qty, market_median > 0) / SUM(market_median * sales_qty, market_median > 0)",
    "number",
    2,
    "basket",
  ],
  [
    "min_price",
    "Минимальная цена конкурентов",
    "Raqobatchilarning eng past narxi",
    "Lowest competitor price",
    "MIN(competitor_price, found)",
    "sum",
    0,
    "sku",
  ],
  [
    "max_price",
    "Максимальная цена конкурентов",
    "Raqobatchilarning eng yuqori narxi",
    "Highest competitor price",
    "MAX(competitor_price, found)",
    "sum",
    0,
    "sku",
  ],
  [
    "price_deviation",
    "Отклонение от нашей цены",
    "Bizning narxdan ogʻish",
    "Deviation from our price",
    "AVERAGE(competitor_price / our_price - 1, found)",
    "percent",
    1,
    "competitor",
  ],
  [
    "coverage",
    "Покрытие",
    "Qamrov",
    "Coverage",
    "COUNT(found) / COUNT()",
    "percent",
    0,
    "competitor",
  ],
  [
    "analog_share",
    "Доля аналогов",
    "Analoglar ulushi",
    "Share of analogues",
    "COUNT(AND(found, is_analog)) / COUNT(found)",
    "percent",
    0,
    "competitor",
  ],
  [
    "promo_share",
    "Доля промо",
    "Aksiyalar ulushi",
    "Share of promotions",
    "COUNT(AND(found, is_promo)) / COUNT(found)",
    "percent",
    0,
    "competitor",
  ],
  [
    "cheaper_count",
    "Мы дешевле",
    "Biz arzonroq",
    "We are cheaper",
    "COUNT(AND(found, our_price < competitor_price))",
    "number",
    0,
    "competitor",
  ],
  [
    "pricier_count",
    "Мы дороже",
    "Biz qimmatroq",
    "We are more expensive",
    "COUNT(AND(found, our_price > competitor_price))",
    "number",
    0,
    "competitor",
  ],
  [
    "equal_count",
    "Цены равны",
    "Narxlar teng",
    "Prices are equal",
    "COUNT(AND(found, our_price = competitor_price))",
    "number",
    0,
    "competitor",
  ],
  [
    "avg_diff",
    "Средняя разница",
    "Oʻrtacha farq",
    "Average difference",
    diff("our_price <> competitor_price"),
    "percent",
    1,
    "competitor",
  ],
  [
    "avg_diff_cheaper",
    "Средняя разница, где мы дешевле",
    "Oʻrtacha farq (biz arzonroq)",
    "Average difference where we are cheaper",
    diff("our_price < competitor_price"),
    "percent",
    1,
    "competitor",
  ],
  [
    "avg_diff_pricier",
    "Средняя разница, где мы дороже",
    "Oʻrtacha farq (biz qimmatroq)",
    "Average difference where we are more expensive",
    diff("our_price > competitor_price"),
    "percent",
    1,
    "competitor",
  ],
];

/** Значения стандартных метрик по умолчанию. */
export const STANDARD_DEFAULTS: readonly MockMetric[] = STANDARD_ROWS.map(
  ([code, ru, uz, en, formula, format, decimals, level]) => ({
    code,
    name: { ru, uz, en },
    formula,
    format,
    decimals,
    level,
    isStandard: true,
    version: 1,
    updatedAt: null,
  }),
);

export function seedMetrics(): MockMetric[] {
  return STANDARD_DEFAULTS.map((item) => ({ ...item, name: { ...item.name } }));
}

/** Ответ API по записи; `fields` — поля, которые читает формула. */
export function toMetric(row: MockMetric, fields: Metric["fields"]): Metric {
  const base = STANDARD_DEFAULTS.find((item) => item.code === row.code);
  const customized =
    base !== undefined &&
    (base.formula !== row.formula ||
      base.format !== row.format ||
      base.decimals !== row.decimals ||
      base.name.ru !== row.name.ru ||
      base.name.uz !== row.name.uz ||
      base.name.en !== row.name.en);
  return {
    code: row.code,
    name: { ...row.name },
    formula: row.formula,
    format: row.format,
    decimals: row.decimals,
    level: row.level,
    is_standard: row.isStandard,
    is_customized: customized,
    default_formula: base?.formula ?? null,
    fields,
    version: row.version,
    updated_at: row.updatedAt,
  };
}
