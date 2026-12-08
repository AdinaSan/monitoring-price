import { FormulaField, type FormulaRow } from '../../metrics/formula';
import type { PiRow } from '../../pi/domain/pi-rows';

/** Вклад одного SKU конкурента в отклонение PI от паритета (BE-11.04). */
export interface Contribution {
  chainId: string;
  regionId: string;
  skuId: string;
  ourPrice: number;
  competitorPrice: number;
  salesQty: number;
  /** Вес SKU в PI сети: доля в обороте конкурента по найденным SKU, c·q / Σ c·q. */
  weight: number;
  /** Отклонение нашей цены от цены конкурента: o / c − 1. */
  deviation: number;
  /** Вклад в PI − 1: вес × отклонение = (o − c)·q / Σ c·q. */
  contribution: number;
}

interface Priced {
  row: PiRow;
  our: number | null;
  competitor: number;
  qty: number;
}

/**
 * Вклад SKU в отклонение PI от 1 (ТЗ, раздел 5 «SKU с наибольшим вкладом»; макет «Индексы»:
 * «вес SKU × отклонение цены»). PI − 1 = Σ (o − c)·q / Σ c·q, поэтому вклады SKU сети в сумме дают
 * ровно PI − 1 по формуле ТЗ: положительный — SKU тянет PI вверх (мы дороже), отрицательный — вниз.
 * Сеть — все переданные строки сети (разрез по региону задаёт вызывающий фильтром строк).
 * Сортировка — по модулю вклада, сильнейшие сверху.
 */
export function contributions(rows: readonly PiRow[]): Contribution[] {
  const byChain = new Map<string, Priced[]>();
  for (const row of rows) {
    const priced = pricedOf(row);
    if (priced === null) continue;
    const members = byChain.get(row.chainId);
    if (members) members.push(priced);
    else byChain.set(row.chainId, [priced]);
  }
  const result: Contribution[] = [];
  for (const members of byChain.values()) {
    const denominator = members.reduce(
      (sum, item) => sum + item.competitor * item.qty,
      0,
    );
    if (denominator <= 0) continue;
    for (const { row, our, competitor, qty } of members) {
      if (our === null) continue;
      result.push({
        chainId: row.chainId,
        regionId: row.regionId,
        skuId: row.skuId,
        ourPrice: our,
        competitorPrice: competitor,
        salesQty: qty,
        weight: (competitor * qty) / denominator,
        deviation: our / competitor - 1,
        contribution: ((our - competitor) * qty) / denominator,
      });
    }
  }
  return result.sort(
    (a, b) =>
      Math.abs(b.contribution) - Math.abs(a.contribution) ||
      a.chainId.localeCompare(b.chainId) ||
      a.skuId.localeCompare(b.skuId),
  );
}

/** Строка входит в знаменатель PI: найдена, есть цена конкурента и объём (как SUM(…, found)). */
function pricedOf(row: PiRow): Priced | null {
  const values: FormulaRow = row.values;
  const competitor = numberOf(values[FormulaField.CompetitorPrice]);
  const qty = numberOf(values[FormulaField.SalesQty]);
  if (values[FormulaField.Found] !== true || competitor === null) return null;
  if (qty === null || competitor <= 0) return null;
  return {
    row,
    our: numberOf(values[FormulaField.OurPrice]),
    competitor,
    qty,
  };
}

function numberOf(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}
