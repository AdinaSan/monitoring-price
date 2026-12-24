import {
  buildComposition,
  compositionCounts,
  compositionDiff,
  compositionSignature,
  representativePrice,
  type DesiredSku,
  type DesiredStorePrice,
} from './composition';

const sku = (id: string, salesQty: number | null = 10): DesiredSku => ({
  skuId: id,
  skuCode: id,
  skuName: id,
  salesQty,
  purchasePrice: null,
});
const price = (
  skuId: string,
  ourStoreId: string,
  value: number,
): DesiredStorePrice => ({
  skuId,
  ourStoreId,
  price: value,
  regularPrice: null,
  promoUntil: null,
});

describe('basket composition from the directory', () => {
  it('takes the price most of our stores have; on a tie the lower one', () => {
    expect(
      representativePrice([
        price('a', 's1', 5000),
        price('a', 's2', 4800),
        price('a', 's3', 5000),
      ])?.price,
    ).toBe(5000);
    expect(
      representativePrice([price('a', 's1', 5000), price('a', 's2', 4800)])
        ?.price,
    ).toBe(4800);
    expect(representativePrice([])).toBeNull();
  });

  it('builds items in the chosen order with sales and per-store prices', () => {
    const composition = buildComposition(
      [sku('b', null), sku('a', 7)],
      [price('a', 's1', 4000), price('z', 's1', 1)],
    );
    expect(composition.items.map((item) => item.skuId)).toEqual(['b', 'a']);
    expect(composition.items[0]).toMatchObject({ ourPrice: null, salesQty: 0 });
    expect(composition.items[1]).toMatchObject({ ourPrice: 4000, salesQty: 7 });
    expect(composition.storePrices).toEqual([
      { skuId: 'a', ourStoreId: 's1', price: 4000, regularPrice: null },
    ]);
  });

  it('has the same signature for equal compositions and a different one after a price change', () => {
    const skus = [sku('a')];
    const first = buildComposition(skus, [
      price('a', 's1', 4000),
      price('a', 's2', 4100),
    ]);
    const reordered = buildComposition(skus, [
      price('a', 's2', 4100),
      price('a', 's1', 4000),
    ]);
    // Цена «по корзине» при равенстве голосов — меньшая, поэтому порядок цен не важен.
    expect(compositionSignature(first)).toBe(compositionSignature(reordered));
    const changed = buildComposition(skus, [
      price('a', 's1', 4000),
      price('a', 's2', 4200),
    ]);
    expect(compositionSignature(first)).not.toBe(compositionSignature(changed));
  });

  it('counts what will not enter the index and what changes', () => {
    expect(
      compositionCounts(
        [sku('a'), sku('b', null), sku('c', 0)],
        [price('a', 's1', 4000), price('c', 's1', 100)],
      ),
    ).toEqual({ skus: 3, withoutPrice: 1, withoutSales: 2 });
    expect(compositionDiff(['a', 'b'], ['b', 'c', 'd'])).toEqual({
      added: 2,
      removed: 1,
    });
  });
});
