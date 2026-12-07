import { parseLocalDate } from '../../dashboard/domain/collection-days';
import {
  bucketsOf,
  mergeDays,
  monthRange,
  previousRange,
  StatsGroupBy,
  totalsOf,
} from './operator-stats';

const range = (from: string, to: string) => ({
  from: parseLocalDate(from),
  to: parseLocalDate(to),
});

const DAYS = mergeDays(
  [
    { date: '2026-10-05', visits: 2, minutes: 100.4 },
    { date: '2026-10-13', visits: 1, minutes: 50 },
  ],
  [
    { date: '2026-10-05', rows: 80, withWarnings: 4 },
    { date: '2026-10-31', rows: 20, withWarnings: 0 },
  ],
);

describe('operator stats', () => {
  it('merges visits and rows per day and totals them', () => {
    expect(DAYS.get('2026-10-05')).toEqual({
      date: '2026-10-05',
      visits: 2,
      minutes: 100.4,
      rows: 80,
      withWarnings: 4,
    });
    expect(totalsOf(DAYS.values())).toEqual({
      visits: 3,
      visit_minutes_total: 150,
      visit_minutes_avg: 50,
      rows_checked: 100,
      rows_with_warnings: 4,
      warning_share_percent: 4,
    });
    expect(totalsOf([])).toMatchObject({
      visit_minutes_avg: null,
      warning_share_percent: null,
    });
  });

  it('groups by ISO week, clipping the first and last week to the period', () => {
    const buckets = bucketsOf(
      range('2026-10-01', '2026-10-31'),
      StatsGroupBy.Week,
      DAYS,
    );
    expect(buckets.map((b) => [b.from, b.to, b.iso_week])).toEqual([
      ['2026-10-01', '2026-10-04', 40],
      ['2026-10-05', '2026-10-11', 41],
      ['2026-10-12', '2026-10-18', 42],
      ['2026-10-19', '2026-10-25', 43],
      ['2026-10-26', '2026-10-31', 44],
    ]);
    expect(buckets.map((b) => b.rows_checked)).toEqual([0, 80, 0, 0, 20]);
    expect(buckets[2]).toMatchObject({ visits: 1, visit_minutes_total: 50 });
  });

  it('groups by day and by month', () => {
    expect(
      bucketsOf(range('2026-10-05', '2026-10-07'), StatsGroupBy.Day, DAYS).map(
        (b) => [b.from, b.visits, b.iso_week],
      ),
    ).toEqual([
      ['2026-10-05', 2, null],
      ['2026-10-06', 0, null],
      ['2026-10-07', 0, null],
    ]);
    expect(
      bucketsOf(
        range('2026-08-15', '2026-10-31'),
        StatsGroupBy.Month,
        DAYS,
      ).map((b) => [b.from, b.to, b.rows_checked]),
    ).toEqual([
      ['2026-08-15', '2026-08-31', 0],
      ['2026-09-01', '2026-09-30', 0],
      ['2026-10-01', '2026-10-31', 100],
    ]);
  });

  it('takes the previous period of the same length and whole months', () => {
    expect(previousRange(range('2026-10-01', '2026-10-31'))).toEqual(
      range('2026-08-31', '2026-09-30'),
    );
    expect(monthRange('2028-02')).toEqual(range('2028-02-01', '2028-02-29'));
  });
});
