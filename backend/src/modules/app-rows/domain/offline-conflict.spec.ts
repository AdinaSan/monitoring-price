import { MarketStatus, RowStatus } from '../../../common/enums';
import {
  type LateEntryFacts,
  lateEntryConflict,
  offlineEnteredAt,
  SyncConflictReason,
} from './offline-conflict';

const ME = 'operator-a';
const OTHER = 'operator-b';
const base: LateEntryFacts = {
  marketStatus: MarketStatus.InProgress,
  rowStatus: RowStatus.NotMarked,
  rowVersion: 3,
  sentVersion: 3,
  holderId: null,
  operatorId: ME,
};

describe('lateEntryConflict', () => {
  it('accepts an untouched row of a free market', () => {
    expect(lateEntryConflict(base)).toBeNull();
    expect(lateEntryConflict({ ...base, holderId: ME })).toBeNull();
  });

  it.each([
    [{ marketStatus: MarketStatus.Approved }, SyncConflictReason.TaskClosed],
    [
      { marketStatus: MarketStatus.NotCollected },
      SyncConflictReason.TaskClosed,
    ],
    [{ rowStatus: RowStatus.OfficeChecked }, SyncConflictReason.OfficeChecked],
    [{ holderId: OTHER }, SyncConflictReason.TaskTaken],
    [{ rowVersion: 4 }, SyncConflictReason.RowChanged],
  ])('gives priority to the office: %o → %s', (change, reason) => {
    expect(lateEntryConflict({ ...base, ...change })).toBe(reason);
  });
});

describe('offlineEnteredAt', () => {
  const now = new Date('2026-12-14T12:00:00Z');

  it('keeps the phone time when it is in the past', () => {
    const saved = new Date('2026-12-14T10:00:00Z');
    expect(offlineEnteredAt(saved, now)).toEqual(saved);
  });

  it('clamps a phone clock running ahead', () => {
    expect(offlineEnteredAt(new Date('2026-12-14T13:00:00Z'), now)).toEqual(
      now,
    );
  });
});
