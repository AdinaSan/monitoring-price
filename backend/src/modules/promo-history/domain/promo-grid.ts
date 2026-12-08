import type { ChainKind } from '../../../common/enums';
import { type WeekRef, weekKey } from '../../analytics/domain/period-weeks';
import { chainOf, groupBy, type PromoObservation } from './promo-observation';

/** Клетка сетки «сеть × неделя» виджета «Промо конкурентов по SKU». */
export enum PromoCell {
  /** Хотя бы в одном маркете сети — акция. */
  Promo = 'promo',
  /** Товар видели, акции не было. */
  Regular = 'regular',
  /** Наблюдений нет: маркет не собрали или товара не было. */
  None = 'none',
}

export interface PromoGridRow {
  chain: { chainId: string; chainName: string; chainKind: ChainKind };
  cells: PromoCell[];
}

/** Сетка «сеть × неделя» по оси `weeks` (по возрастанию); сети — по названию. */
export function promoGrid(
  observations: readonly PromoObservation[],
  weeks: readonly WeekRef[],
): PromoGridRow[] {
  return [...groupBy(observations, (o) => o.chainId).values()]
    .map((chainObservations) => {
      const states = new Map<string, PromoCell>();
      for (const observation of chainObservations) {
        const key = weekKey(observation.week);
        if (observation.isPromo) states.set(key, PromoCell.Promo);
        else if (!states.has(key)) states.set(key, PromoCell.Regular);
      }
      return {
        chain: chainOf(chainObservations),
        cells: weeks.map((week) => states.get(weekKey(week)) ?? PromoCell.None),
      };
    })
    .sort((a, b) => a.chain.chainName.localeCompare(b.chain.chainName));
}
