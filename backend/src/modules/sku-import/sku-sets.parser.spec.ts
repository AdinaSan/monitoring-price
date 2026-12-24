import { SkuSet } from '../../common/enums';
import { ImportIssueCode } from '../imports/issues/import-issue-code.enum';
import { readSkuSets } from './sku-sets.parser';

describe('readSkuSets', () => {
  it.each([
    ['KVI', [SkuSet.Kvi]],
    ['kvi, TOP', [SkuSet.Kvi, SkuSet.Top]],
    ['TOP; skvi ;TOP', [SkuSet.Skvi, SkuSet.Top]],
    ['First price', [SkuSet.FirstPrice]],
    ['FIRST_PRICE,KVI', [SkuSet.Kvi, SkuSet.FirstPrice]],
  ])('reads %s', (cell, sets) => {
    expect(readSkuSets(cell)).toEqual({ ok: true, value: sets });
  });

  it.each([null, '', '  ', '#N/A', ' ; , '])(
    'treats %p as "not given"',
    (cell) => {
      expect(readSkuSets(cell)).toEqual({ ok: true, value: null });
    },
  );

  it('reports only the unknown names', () => {
    expect(readSkuSets('KVI, KVY; 5')).toEqual({
      ok: false,
      code: ImportIssueCode.InvalidValue,
      params: { value: 'KVY, 5', allowed: 'KVI, SKVI, TOP, First Price' },
    });
  });
});
