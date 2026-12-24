import { WidgetEmptyReason } from '../widget.enums';
import {
  changesEmptyReason,
  type ChangesSummary,
  emptyUnless,
} from './empty-reason';

const full: ChangesSummary = {
  collections: 2,
  priced: 1,
  comparable: 1,
  changes: 3,
  byCategory: false,
};

describe('empty widget reason', () => {
  it('explains why a comparison is empty, the earliest cause first', () => {
    const reason = (patch: Partial<ChangesSummary>) =>
      changesEmptyReason({ ...full, ...patch });
    expect(reason({})).toBeNull();
    expect(reason({ collections: 0 })).toBe(WidgetEmptyReason.NoCollections);
    expect(reason({ priced: 0 })).toBe(WidgetEmptyReason.NoPrices);
    expect(reason({ comparable: 0 })).toBe(
      WidgetEmptyReason.NoEarlierCollection,
    );
    expect(reason({ changes: 0 })).toBe(WidgetEmptyReason.NoCommonPrices);
    expect(reason({ changes: 0, byCategory: true })).toBe(
      WidgetEmptyReason.NoSelectionData,
    );
  });

  it('separates «no collections» from the widget’s own reason', () => {
    const { NoVisits, NoCollections } = WidgetEmptyReason;
    expect(emptyUnless(true, [], NoVisits)).toBeNull();
    expect(emptyUnless(false, [], NoVisits)).toBe(NoCollections);
    expect(emptyUnless(false, ['wave'], NoVisits)).toBe(NoVisits);
  });
});
