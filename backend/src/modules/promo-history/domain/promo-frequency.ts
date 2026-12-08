import type { ChainKind } from '../../../common/enums';
import {
  type WeekRef,
  weekKey,
  weeksBetween,
} from '../../analytics/domain/period-weeks';
import type { PromoEpisode } from './promo-episodes';
import { averageOf } from '../../analytics/domain/numbers';
import { chainOf, groupBy, type PromoObservation } from './promo-observation';

/** Частота акций сети: недели с наблюдениями, недели с акцией, акции и интервал между ними. */
export interface ChainPromoFrequency {
  chain: { chainId: string; chainName: string; chainKind: ChainKind };
  weeksObserved: number;
  weeksWithPromo: number;
  /** Акций сети: подряд идущие недели, где хотя бы в одном маркете сети была акция. */
  promotions: number;
  /** В среднем раз в N недель — между стартами соседних акций; меньше двух акций — null. */
  averageIntervalWeeks: number | null;
  /** Недель между стартами соседних акций сети. */
  intervals: number[];
}

export interface PromoFrequency {
  weeksObserved: number;
  weeksWithPromo: number;
  promotions: number;
  averageIntervalWeeks: number | null;
  /** Средняя скидка эпизодов (где скидка известна), %. */
  averageDiscountPercent: number | null;
  chains: ChainPromoFrequency[];
}

interface WeekState {
  week: WeekRef;
  promo: boolean;
}

/**
 * Частота акций SKU (BE-7.03; макет «Промо конкурентов по SKU»: «Акций за 12 нед.»,
 * «В среднем раз в 3 нед.», «Средняя скидка»). Неделя сети «с акцией», если акцию видели
 * хотя бы в одном её маркете; акция сети — подряд идущие такие недели среди недель с наблюдениями.
 */
export function promoFrequency(
  observations: readonly PromoObservation[],
  episodes: readonly PromoEpisode[],
): PromoFrequency {
  const chains = [...groupBy(observations, (o) => o.chainId).values()]
    .map(chainFrequency)
    .sort((a, b) => a.chain.chainName.localeCompare(b.chain.chainName));
  const allWeeks = weekStates(observations);
  const intervals = chains.flatMap((chain) => chain.intervals);
  return {
    weeksObserved: allWeeks.length,
    weeksWithPromo: allWeeks.filter((state) => state.promo).length,
    promotions: chains.reduce((total, chain) => total + chain.promotions, 0),
    averageIntervalWeeks: averageOf(intervals),
    averageDiscountPercent: averageOf(
      episodes.flatMap((episode) =>
        episode.discountPercent === null ? [] : [episode.discountPercent],
      ),
    ),
    chains,
  };
}

function chainFrequency(
  observations: readonly PromoObservation[],
): ChainPromoFrequency {
  const weeks = weekStates(observations);
  const starts: WeekRef[] = [];
  weeks.forEach((state, index) => {
    if (state.promo && weeks[index - 1]?.promo !== true)
      starts.push(state.week);
  });
  const intervals: number[] = [];
  starts.reduce<WeekRef | undefined>((previous, start) => {
    if (previous !== undefined) {
      intervals.push(weeksBetween(previous.startsAt, start.startsAt));
    }
    return start;
  }, undefined);
  return {
    chain: chainOf(observations),
    weeksObserved: weeks.length,
    weeksWithPromo: weeks.filter((state) => state.promo).length,
    promotions: starts.length,
    averageIntervalWeeks: averageOf(intervals),
    intervals,
  };
}

/** Недели с наблюдениями по возрастанию; неделя «с акцией», если акция была хоть в одном маркете. */
function weekStates(observations: readonly PromoObservation[]): WeekState[] {
  const byWeek = new Map<string, WeekState>();
  for (const observation of observations) {
    const key = weekKey(observation.week);
    const known = byWeek.get(key);
    byWeek.set(key, {
      week:
        known === undefined || observation.week.startsAt < known.week.startsAt
          ? observation.week
          : known.week,
      promo: (known?.promo ?? false) || observation.isPromo,
    });
  }
  return [...byWeek.values()].sort(
    (a, b) => a.week.startsAt.getTime() - b.week.startsAt.getTime(),
  );
}
