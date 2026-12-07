import { MarketStatus, RowStatus } from '../../../common/enums';
import {
  attentionRank,
  countByKind,
  MarketAttentionKind,
  marketAttention,
} from './market-attention';
import { percent, progressPercent, rowProgress } from './progress';

const NOW = new Date('2026-12-15T10:00:00Z');
const BEFORE = new Date('2026-12-14T19:00:00Z');
const AFTER = new Date('2026-12-16T19:00:00Z');

describe('marketAttention', () => {
  it.each([
    [MarketStatus.Rework, AFTER, false, [MarketAttentionKind.Rework]],
    [MarketStatus.InProgress, AFTER, false, [MarketAttentionKind.Stuck]],
    [MarketStatus.InProgress, AFTER, true, []],
    [MarketStatus.Collected, AFTER, false, []],
    [MarketStatus.Collected, BEFORE, false, [MarketAttentionKind.Overdue]],
    [
      MarketStatus.Rework,
      BEFORE,
      false,
      [MarketAttentionKind.Overdue, MarketAttentionKind.Rework],
    ],
    [MarketStatus.Approved, BEFORE, false, []],
    [
      MarketStatus.NotCollected,
      BEFORE,
      false,
      [MarketAttentionKind.NotCollected],
    ],
  ])(
    '%s with deadline %s and lock=%s → %j',
    (status, waveEndsAt, hasActiveLock, kinds) => {
      expect(
        marketAttention({ status, waveEndsAt, hasActiveLock }, NOW),
      ).toEqual(kinds);
    },
  );

  it('ranks overdue first and counts every reason', () => {
    expect(attentionRank([MarketAttentionKind.Stuck])).toBeGreaterThan(
      attentionRank([MarketAttentionKind.Rework, MarketAttentionKind.Overdue]),
    );
    expect(
      countByKind([
        { kinds: [MarketAttentionKind.Overdue, MarketAttentionKind.Rework] },
        { kinds: [MarketAttentionKind.Rework] },
      ]),
    ).toEqual({ overdue: 1, not_collected: 0, rework: 2, stuck: 0 });
  });
});

describe('rowProgress', () => {
  it('sums statuses, warnings and the marked share', () => {
    const rows = rowProgress([
      { status: RowStatus.NotMarked, rows: 25, withWarnings: 0 },
      { status: RowStatus.Entered, rows: 50, withWarnings: 0 },
      { status: RowStatus.Attention, rows: 5, withWarnings: 5 },
      { status: RowStatus.OfficeChecked, rows: 20, withWarnings: 2 },
    ]);
    expect(rows).toEqual({
      total: 100,
      not_marked: 25,
      marked: 75,
      attention: 5,
      rework: 0,
      office_checked: 20,
      with_warnings: 7,
    });
    expect(progressPercent(rows)).toBe(75);
    expect(percent(1, 3)).toBe(33.3);
    expect(percent(0, 0)).toBeNull();
  });
});
