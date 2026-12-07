import { MetricFormat, MetricLevel } from '../../../common/enums';

export interface LocalizedName {
  ru: string;
  uz: string;
  en: string;
}

/** Стандартная метрика из ТЗ (Q-41, Q-45, Q-48): офис может поменять её и вернуть к этим значениям. */
export interface StandardMetric {
  code: string;
  name: LocalizedName;
  formula: string;
  format: MetricFormat;
  decimals: number;
  level: MetricLevel;
}

const PI_DECIMALS = 2;
const PERCENT_DECIMALS = 1;
const WHOLE = 0;

/** «Средняя разница» (Q-45): база — наша цена (`first_price_diff_base = ours`): конкурент / наша − 1. */
const diff = (condition: string) =>
  `AVERAGE(competitor_price / our_price - 1, AND(found, ${condition}))`;

/** Порядок — как в «Настройки → Метрики и формулы». */
export const STANDARD_METRICS: readonly StandardMetric[] = [
  {
    code: 'pi',
    name: {
      ru: 'Прайс-индекс (PI)',
      uz: 'Narx indeksi (PI)',
      en: 'Price index (PI)',
    },
    formula:
      'SUM(our_price * sales_qty, found) / SUM(competitor_price * sales_qty, found)',
    format: MetricFormat.Number,
    decimals: PI_DECIMALS,
    level: MetricLevel.Competitor,
  },
  {
    code: 'market_median',
    name: { ru: 'Медиана рынка', uz: 'Bozor medianasi', en: 'Market median' },
    formula: 'IF(COUNT(found) >= 3, MEDIAN(competitor_price, found), NA())',
    format: MetricFormat.Sum,
    decimals: WHOLE,
    level: MetricLevel.Sku,
  },
  {
    code: 'pi_median',
    name: {
      ru: 'PI к медиане рынка',
      uz: 'Bozor medianasiga nisbatan PI',
      en: 'PI to market median',
    },
    formula:
      'SUM(our_price * sales_qty, market_median > 0) / SUM(market_median * sales_qty, market_median > 0)',
    format: MetricFormat.Number,
    decimals: PI_DECIMALS,
    level: MetricLevel.Basket,
  },
  {
    code: 'min_price',
    name: {
      ru: 'Минимальная цена конкурентов',
      uz: 'Raqobatchilarning eng past narxi',
      en: 'Lowest competitor price',
    },
    formula: 'MIN(competitor_price, found)',
    format: MetricFormat.Sum,
    decimals: WHOLE,
    level: MetricLevel.Sku,
  },
  {
    code: 'max_price',
    name: {
      ru: 'Максимальная цена конкурентов',
      uz: 'Raqobatchilarning eng yuqori narxi',
      en: 'Highest competitor price',
    },
    formula: 'MAX(competitor_price, found)',
    format: MetricFormat.Sum,
    decimals: WHOLE,
    level: MetricLevel.Sku,
  },
  {
    code: 'price_deviation',
    name: {
      ru: 'Отклонение от нашей цены',
      uz: 'Bizning narxdan ogʻish',
      en: 'Deviation from our price',
    },
    formula: 'AVERAGE(competitor_price / our_price - 1, found)',
    format: MetricFormat.Percent,
    decimals: PERCENT_DECIMALS,
    level: MetricLevel.Competitor,
  },
  {
    code: 'coverage',
    name: { ru: 'Покрытие', uz: 'Qamrov', en: 'Coverage' },
    formula: 'COUNT(found) / COUNT()',
    format: MetricFormat.Percent,
    decimals: WHOLE,
    level: MetricLevel.Competitor,
  },
  {
    code: 'analog_share',
    name: {
      ru: 'Доля аналогов',
      uz: 'Analoglar ulushi',
      en: 'Share of analogues',
    },
    formula: 'COUNT(AND(found, is_analog)) / COUNT(found)',
    format: MetricFormat.Percent,
    decimals: WHOLE,
    level: MetricLevel.Competitor,
  },
  {
    code: 'promo_share',
    name: {
      ru: 'Доля промо',
      uz: 'Aksiyalar ulushi',
      en: 'Share of promotions',
    },
    formula: 'COUNT(AND(found, is_promo)) / COUNT(found)',
    format: MetricFormat.Percent,
    decimals: WHOLE,
    level: MetricLevel.Competitor,
  },
  {
    code: 'cheaper_count',
    name: { ru: 'Мы дешевле', uz: 'Biz arzonroq', en: 'We are cheaper' },
    formula: 'COUNT(AND(found, our_price < competitor_price))',
    format: MetricFormat.Number,
    decimals: WHOLE,
    level: MetricLevel.Competitor,
  },
  {
    code: 'pricier_count',
    name: { ru: 'Мы дороже', uz: 'Biz qimmatroq', en: 'We are more expensive' },
    formula: 'COUNT(AND(found, our_price > competitor_price))',
    format: MetricFormat.Number,
    decimals: WHOLE,
    level: MetricLevel.Competitor,
  },
  {
    code: 'equal_count',
    name: { ru: 'Цены равны', uz: 'Narxlar teng', en: 'Prices are equal' },
    formula: 'COUNT(AND(found, our_price = competitor_price))',
    format: MetricFormat.Number,
    decimals: WHOLE,
    level: MetricLevel.Competitor,
  },
  {
    code: 'avg_diff',
    name: {
      ru: 'Средняя разница',
      uz: 'Oʻrtacha farq',
      en: 'Average difference',
    },
    formula: diff('our_price <> competitor_price'),
    format: MetricFormat.Percent,
    decimals: PERCENT_DECIMALS,
    level: MetricLevel.Competitor,
  },
  {
    code: 'avg_diff_cheaper',
    name: {
      ru: 'Средняя разница, где мы дешевле',
      uz: 'Oʻrtacha farq (biz arzonroq)',
      en: 'Average difference where we are cheaper',
    },
    formula: diff('our_price < competitor_price'),
    format: MetricFormat.Percent,
    decimals: PERCENT_DECIMALS,
    level: MetricLevel.Competitor,
  },
  {
    code: 'avg_diff_pricier',
    name: {
      ru: 'Средняя разница, где мы дороже',
      uz: 'Oʻrtacha farq (biz qimmatroq)',
      en: 'Average difference where we are more expensive',
    },
    formula: diff('our_price > competitor_price'),
    format: MetricFormat.Percent,
    decimals: PERCENT_DECIMALS,
    level: MetricLevel.Competitor,
  },
];

export function standardMetric(code: string): StandardMetric | undefined {
  return STANDARD_METRICS.find((metric) => metric.code === code);
}
