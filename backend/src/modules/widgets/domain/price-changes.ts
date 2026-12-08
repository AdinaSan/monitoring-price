import { averageOf, roundTo } from '../../analytics/domain/numbers';
import { PERCENT_DECIMALS, PRICE_DECIMALS } from './price-series';

const PERCENT = 100;

export interface CategoryInfo {
  id: string | null;
  nameRu: string | null;
  nameUz: string | null;
  nameEn: string | null;
}

/**
 * Сравнение цен SKU между волной и волной сравнения одной корзины (из SQL): пары «тот же SKU
 * в том же маркете в обеих волнах», средние цены и средний коэффициент «сейчас / тогда».
 */
export interface SkuPairAggregate {
  skuId: string;
  skuCode: string;
  skuName: string;
  category: CategoryInfo;
  pairs: number;
  current: number;
  previous: number;
  ratio: number;
}

export interface SkuChange {
  sku: { id: string; code: string; name: string };
  category: CategoryInfo;
  /** Сколько маркетов сравнили (пар). */
  stores: number;
  currentPrice: number;
  previousPrice: number;
  /** Средний по маркетам рост цены, % (до 0,1). */
  changePercent: number;
}

export interface CategoryChange {
  category: CategoryInfo;
  skus: number;
  /** Средний рост цены SKU категории, % (простое среднее по SKU). */
  changePercent: number | null;
  rising: number;
  falling: number;
}

/**
 * Изменения цен по SKU (BE-7.04): SKU в нескольких корзинах — среднее, взвешенное числом пар.
 * Изменение SKU — среднее по маркетам (cur / prev − 1): маркет с дорогой ценой не перевешивает.
 */
export function mergeSkuChanges(
  aggregates: readonly SkuPairAggregate[],
): SkuChange[] {
  const bySku = new Map<string, SkuPairAggregate[]>();
  for (const aggregate of aggregates) {
    bySku.set(aggregate.skuId, [
      ...(bySku.get(aggregate.skuId) ?? []),
      aggregate,
    ]);
  }
  return [...bySku.values()].flatMap((group) => {
    const [sample] = group;
    const pairs = group.reduce((total, item) => total + item.pairs, 0);
    if (sample === undefined || pairs === 0) return [];
    const weighted = (pick: (item: SkuPairAggregate) => number) =>
      group.reduce((total, item) => total + pick(item) * item.pairs, 0) / pairs;
    return [
      {
        sku: { id: sample.skuId, code: sample.skuCode, name: sample.skuName },
        category: sample.category,
        stores: pairs,
        currentPrice: roundTo(
          weighted((item) => item.current),
          PRICE_DECIMALS,
        ),
        previousPrice: roundTo(
          weighted((item) => item.previous),
          PRICE_DECIMALS,
        ),
        changePercent: roundTo(
          (weighted((item) => item.ratio) - 1) * PERCENT,
          PERCENT_DECIMALS,
        ),
      },
    ];
  });
}

/** «Самые подорожавшие»: только подорожавшие, по убыванию роста, затем по названию. */
export function topRisers(
  changes: readonly SkuChange[],
  limit: number,
): SkuChange[] {
  return changes
    .filter((change) => change.changePercent > 0)
    .sort(
      (a, b) =>
        b.changePercent - a.changePercent ||
        a.sku.name.localeCompare(b.sku.name),
    )
    .slice(0, limit);
}

/**
 * «Цены по категориям»: средний рост цены SKU категории (простое среднее по SKU), сколько SKU
 * подорожало и подешевело. SKU без категории — одна группа с `id = null`. По убыванию роста.
 */
export function categoryChanges(
  changes: readonly SkuChange[],
): CategoryChange[] {
  const byCategory = new Map<string | null, SkuChange[]>();
  for (const change of changes) {
    const key = change.category.id;
    byCategory.set(key, [...(byCategory.get(key) ?? []), change]);
  }
  return [...byCategory.values()]
    .flatMap((group) => {
      const [sample] = group;
      if (sample === undefined) return [];
      return [
        {
          category: sample.category,
          skus: group.length,
          changePercent: averageOf(group.map((change) => change.changePercent)),
          rising: group.filter((change) => change.changePercent > 0).length,
          falling: group.filter((change) => change.changePercent < 0).length,
        },
      ];
    })
    .sort(
      (a, b) =>
        (b.changePercent ?? 0) - (a.changePercent ?? 0) ||
        (a.category.nameRu ?? '').localeCompare(b.category.nameRu ?? ''),
    );
}
