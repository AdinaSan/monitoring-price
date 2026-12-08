import {
  categoryChanges,
  mergeSkuChanges,
  type SkuPairAggregate,
  topRisers,
} from './price-changes';

const dairy = { id: 'dairy', nameRu: 'Молочное', nameUz: null, nameEn: null };
const fruit = { id: 'fruit', nameRu: 'Фрукты', nameUz: null, nameEn: null };
const none = { id: null, nameRu: null, nameUz: null, nameEn: null };

const aggregate = (
  skuId: string,
  ratio: number,
  overrides: Partial<SkuPairAggregate> = {},
): SkuPairAggregate => ({
  skuId,
  skuCode: `code-${skuId}`,
  skuName: `SKU ${skuId}`,
  category: dairy,
  pairs: 2,
  current: 1_000 * ratio,
  previous: 1_000,
  ratio,
  ...overrides,
});

describe('price changes (BE-7.04)', () => {
  it('merges an SKU from several baskets weighting by compared stores', () => {
    const [change] = mergeSkuChanges([
      aggregate('milk', 1.1, { pairs: 3, current: 11_000, previous: 10_000 }),
      aggregate('milk', 1.2, { pairs: 1, current: 12_000, previous: 10_000 }),
    ]);
    expect(change).toEqual({
      sku: { id: 'milk', code: 'code-milk', name: 'SKU milk' },
      category: dairy,
      stores: 4,
      currentPrice: 11_250,
      previousPrice: 10_000,
      changePercent: 12.5,
    });
  });

  it('ranks only risers by growth, then by name, up to the limit', () => {
    const changes = mergeSkuChanges([
      aggregate('b', 1.05),
      aggregate('a', 1.05),
      aggregate('c', 1.12),
      aggregate('d', 0.9),
      aggregate('e', 1),
    ]);
    expect(topRisers(changes, 2).map((change) => change.sku.id)).toEqual([
      'c',
      'a',
    ]);
    expect(topRisers(changes, 10)).toHaveLength(3);
  });

  it('averages SKU changes per category and counts rising and falling SKUs', () => {
    const changes = mergeSkuChanges([
      aggregate('milk', 1.1),
      aggregate('kefir', 0.95),
      aggregate('apple', 1.2, { category: fruit }),
      aggregate('salt', 1.02, { category: none }),
    ]);
    expect(
      categoryChanges(changes).map((change) => [
        change.category.id,
        change.skus,
        change.changePercent,
        change.rising,
        change.falling,
      ]),
    ).toEqual([
      ['fruit', 1, 20, 1, 0],
      ['dairy', 2, 2.5, 1, 1],
      [null, 1, 2, 1, 0],
    ]);
  });
});
