import type { ChainKind } from '../../../common/enums';
import { type WeekRef, weekKey } from '../../analytics/domain/period-weeks';
import { roundTo } from '../../analytics/domain/numbers';

export const PRICE_DECIMALS = 2;
export const PERCENT_DECIMALS = 1;
const PERCENT = 100;

/** Средняя цена SKU в сети за неделю (из SQL). */
export interface ChainWeekPrice {
  chainId: string;
  chainName: string;
  chainKind: ChainKind;
  isoYear: number;
  number: number;
  price: number;
  promo: boolean;
}

export interface PriceSeries {
  chain: { chainId: string; chainName: string; chainKind: ChainKind };
  /** Цена по оси недель; null — в эту неделю не видели. */
  prices: (number | null)[];
  promo: boolean[];
  firstPrice: number | null;
  lastPrice: number | null;
  changePercent: number | null;
}

/** Изменение `to` к `from`, % (до 0,1); `from` нет или 0 — null. */
export function changePercent(
  from: number | null,
  to: number | null,
): number | null {
  if (from === null || to === null || from <= 0) return null;
  return roundTo((to / from - 1) * PERCENT, PERCENT_DECIMALS);
}

/**
 * Ряды «История цены SKU» (BE-7.04): по сети — цена на каждой неделе оси, первая и последняя
 * известная цена и изменение между ними. Сети — по названию.
 */
export function priceSeries(
  rows: readonly ChainWeekPrice[],
  weeks: readonly WeekRef[],
): PriceSeries[] {
  const byChain = new Map<string, ChainWeekPrice[]>();
  for (const row of rows) {
    byChain.set(row.chainId, [...(byChain.get(row.chainId) ?? []), row]);
  }
  return [...byChain.values()]
    .map((chainRows) => toSeries(chainRows, weeks))
    .sort((a, b) => a.chain.chainName.localeCompare(b.chain.chainName));
}

function toSeries(
  rows: readonly ChainWeekPrice[],
  weeks: readonly WeekRef[],
): PriceSeries {
  const [sample] = rows;
  if (sample === undefined) throw new Error('Empty price series');
  const byWeek = new Map(rows.map((row) => [weekKey(row), row]));
  const prices = weeks.map((week) => {
    const row = byWeek.get(weekKey(week));
    return row === undefined ? null : roundTo(row.price, PRICE_DECIMALS);
  });
  const known = prices.filter((price) => price !== null);
  const firstPrice = known[0] ?? null;
  const lastPrice = known.at(-1) ?? null;
  return {
    chain: {
      chainId: sample.chainId,
      chainName: sample.chainName,
      chainKind: sample.chainKind,
    },
    prices,
    promo: weeks.map((week) => byWeek.get(weekKey(week))?.promo ?? false),
    firstPrice,
    lastPrice,
    changePercent: changePercent(firstPrice, lastPrice),
  };
}
