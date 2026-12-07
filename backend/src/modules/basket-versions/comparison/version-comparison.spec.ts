import {
  type ComparableItem,
  compareVersions,
  itemChanges,
} from './version-comparison';

const item = (
  sku: string,
  extra: Partial<ComparableItem> = {},
): ComparableItem => ({
  sku_id: sku,
  sku_code: `code-${sku}`,
  sku_name: `SKU ${sku}`,
  our_price: 10_000,
  our_regular_price: null,
  our_promo_until: null,
  sales_volume: 100,
  purchase_price: 8_000,
  ...extra,
});

describe('basket version comparison', () => {
  it('finds added, removed and changed SKUs with deltas and the sales volume total', () => {
    const result = compareVersions(
      [item('a'), item('b'), item('c', { sales_volume: 50.5 })],
      [
        item('a'),
        item('b', {
          our_price: 12_000,
          sales_volume: 80,
          our_promo_until: '2026-12-20',
          purchase_price: null,
        }),
        item('d', { sales_volume: 0.25 }),
      ],
    );
    expect(result.summary).toEqual({
      items_before: 3,
      items_after: 3,
      added: 1,
      removed: 1,
      changed: 1,
      unchanged: 1,
      sales_volume_before: 250.5,
      sales_volume_after: 180.25,
      sales_volume_delta: -70.25,
      sales_volume_delta_percent: -28,
    });
    expect(result.added.map((added) => added.sku_id)).toEqual(['d']);
    expect(result.removed.map((removed) => removed.sku_id)).toEqual(['c']);
    expect(result.changed[0]?.changes).toEqual({
      our_price: {
        before: 10_000,
        after: 12_000,
        delta: 2_000,
        delta_percent: 20,
      },
      our_promo_until: { before: null, after: '2026-12-20' },
      sales_volume: { before: 100, after: 80, delta: -20, delta_percent: -20 },
      purchase_price: {
        before: 8_000,
        after: null,
        delta: null,
        delta_percent: null,
      },
    });
  });

  it('reports no changes for identical rows and no percent from a zero base', () => {
    expect(itemChanges(item('a'), item('a'))).toEqual({});
    expect(
      itemChanges(
        item('a', { sales_volume: 0 }),
        item('a', { sales_volume: 5 }),
      ).sales_volume,
    ).toEqual({
      before: 0,
      after: 5,
      delta: 5,
      delta_percent: null,
    });
    expect(
      compareVersions([], [item('a')]).summary.sales_volume_delta_percent,
    ).toBeNull();
  });
});
