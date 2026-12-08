import { roundTo } from '../../analytics/domain/numbers';
import { PRICE_DECIMALS } from './price-series';

/** Медиана наблюдённых цен SKU в группе (волна или регион), сум. */
export interface SkuMedian {
  group: string;
  skuId: string;
  price: number;
}

export interface BasketCost {
  /** Сумма медиан по найденным SKU, сум; ничего не нашли — null. */
  cost: number | null;
  skusFound: number;
}

/**
 * «Стоимость корзины» (BE-7.04): сумма медианных цен конкурентов по SKU, найденным в группе.
 * Медиана, а не среднее: одна слишком дешёвая или дорогая сеть не сдвигает сумму (как «медиана
 * рынка» в ТЗ §6). Для сравнимости рядом отдаётся «найдено N из M SKU».
 */
export function basketCosts(
  medians: readonly SkuMedian[],
): Map<string, BasketCost> {
  const sums = new Map<string, { sum: number; skus: number }>();
  for (const median of medians) {
    const known = sums.get(median.group) ?? { sum: 0, skus: 0 };
    sums.set(median.group, {
      sum: known.sum + median.price,
      skus: known.skus + 1,
    });
  }
  return new Map(
    [...sums].map(([group, { sum, skus }]) => [
      group,
      { cost: roundTo(sum, PRICE_DECIMALS), skusFound: skus },
    ]),
  );
}

export interface CommonBasketCost {
  /** SKU, найденные во всех группах: по ним считается сравнимая стоимость. */
  commonSkus: number;
  groups: Map<string, BasketCost & { commonCost: number | null }>;
}

/**
 * «Сравнение регионов»: стоимость корзины каждой группы по SKU, найденным во всех группах
 * (иначе регион, где не нашли дорогой товар, выглядит дешевле), и по всем найденным в группе.
 */
export function commonBasketCost(
  medians: readonly SkuMedian[],
): CommonBasketCost {
  const groups = [...new Set(medians.map((median) => median.group))];
  const skuGroups = new Map<string, Set<string>>();
  for (const median of medians) {
    const set = skuGroups.get(median.skuId) ?? new Set<string>();
    set.add(median.group);
    skuGroups.set(median.skuId, set);
  }
  const common = new Set(
    [...skuGroups]
      .filter(([, members]) => members.size === groups.length)
      .map(([skuId]) => skuId),
  );
  const all = basketCosts(medians);
  const comparable = basketCosts(
    medians.filter((median) => common.has(median.skuId)),
  );
  return {
    commonSkus: common.size,
    groups: new Map(
      groups.map((group) => [
        group,
        {
          cost: all.get(group)?.cost ?? null,
          skusFound: all.get(group)?.skusFound ?? 0,
          commonCost: comparable.get(group)?.cost ?? null,
        },
      ]),
    ),
  };
}
