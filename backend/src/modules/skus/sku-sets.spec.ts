import { SkuSet } from '../../common/enums';
import { countSetChanges, sameSkuSets, sortSkuSets } from './sku-sets';

describe('SKU sets', () => {
  it('sorts and removes repeats', () => {
    expect(sortSkuSets([SkuSet.Top, SkuSet.Kvi, SkuSet.Top])).toEqual([
      SkuSet.Kvi,
      SkuSet.Top,
    ]);
    expect(
      sameSkuSets([SkuSet.Top, SkuSet.Kvi], [SkuSet.Kvi, SkuSet.Top]),
    ).toBe(true);
    expect(sameSkuSets([SkuSet.Kvi], [])).toBe(false);
  });

  it('counts added, removed and kept SKUs per set', () => {
    const changes = countSetChanges([
      { before: [], after: [SkuSet.Kvi, SkuSet.Top] },
      { before: [SkuSet.Kvi], after: [SkuSet.Top] },
      { before: [SkuSet.Kvi], after: [SkuSet.Kvi] },
    ]);
    expect(changes).toEqual([
      { set: SkuSet.Kvi, added: 1, removed: 1, kept: 1 },
      { set: SkuSet.Skvi, added: 0, removed: 0, kept: 0 },
      { set: SkuSet.Top, added: 2, removed: 0, kept: 0 },
      { set: SkuSet.FirstPrice, added: 0, removed: 0, kept: 0 },
    ]);
  });
});
