import { medianOf } from '../../analytics/domain/numbers';
import { basketCosts, commonBasketCost } from './basket-cost';
import { priceSeries } from './price-series';
import { ChainKind } from '../../../common/enums';

describe('basket cost and price series (BE-7.04)', () => {
  it('sums SKU medians per group and counts found SKUs', () => {
    const costs = basketCosts([
      { group: 'w50', skuId: 'milk', price: 14_500.5 },
      { group: 'w50', skuId: 'bread', price: 5_000 },
      { group: 'w51', skuId: 'milk', price: 14_000 },
    ]);
    expect(costs.get('w50')).toEqual({ cost: 19_500.5, skusFound: 2 });
    expect(costs.get('w51')).toEqual({ cost: 14_000, skusFound: 1 });
  });

  it('compares regions on SKUs found in every region', () => {
    const comparison = commonBasketCost([
      { group: 'tashkent', skuId: 'milk', price: 14_000 },
      { group: 'tashkent', skuId: 'caviar', price: 300_000 },
      { group: 'samarkand', skuId: 'milk', price: 15_000 },
    ]);
    expect(comparison.commonSkus).toBe(1);
    expect(comparison.groups.get('tashkent')).toEqual({
      cost: 314_000,
      skusFound: 2,
      commonCost: 14_000,
    });
    expect(comparison.groups.get('samarkand')?.commonCost).toBe(15_000);
  });

  it('computes the market median from three prices', () => {
    expect(medianOf([13_900, 14_500, 14_900, 15_900])).toBe(14_700);
    expect(medianOf([3, 1, 2])).toBe(2);
    expect(medianOf([1, 2])).toBeNull();
  });

  it('aligns chain prices to the week axis with the change', () => {
    const week = (number: number) => ({
      isoYear: 2026,
      number,
      startsAt: new Date(Date.UTC(2026, 11, number - 44)),
    });
    const chain = {
      chainId: 'makro',
      chainName: 'Makro',
      chainKind: ChainKind.Chain,
    };
    const [series] = priceSeries(
      [
        { ...chain, isoYear: 2026, number: 49, price: 13_000, promo: false },
        { ...chain, isoYear: 2026, number: 51, price: 14_300.456, promo: true },
      ],
      [week(49), week(50), week(51)],
    );
    expect(series).toMatchObject({
      prices: [13_000, null, 14_300.46],
      promo: [false, false, true],
      firstPrice: 13_000,
      lastPrice: 14_300.46,
      changePercent: 10,
    });
  });
});
