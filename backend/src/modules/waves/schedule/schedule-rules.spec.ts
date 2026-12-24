import { BasketFrequency } from '../../../common/enums';
import {
  formatLocalDate,
  isoWeekday,
  isoWeekOf,
  type LocalDate,
} from './local-date';
import {
  firstStartAfter,
  latestStartOnOrBefore,
  type ScheduleRule,
} from './schedule-rules';
import { localDateOf, startOfLocalDay } from './time-zone';

const TZ = 'Asia/Tashkent';
const MONDAY = 1;
const WEDNESDAY = 3;
const SUNDAY = 7;

function date(text: string): LocalDate {
  const [year = 0, month = 0, day = 0] = text.split('-').map(Number);
  return { year, month, day };
}

const rule = (frequency: BasketFrequency, startWeekday = MONDAY) =>
  ({ frequency, startWeekday }) satisfies ScheduleRule;

const text = (value: LocalDate | null) =>
  value === null ? null : formatLocalDate(value);
const latest = (r: ScheduleRule, on: string, anchor: string | null = null) =>
  text(
    latestStartOnOrBefore(r, date(on), anchor === null ? null : date(anchor)),
  );
const next = (r: ScheduleRule, on: string, anchor: string | null = null) =>
  text(firstStartAfter(r, date(on), anchor === null ? null : date(anchor)));

describe('local dates and ISO weeks', () => {
  it.each([
    ['2026-12-07', 2026, 50],
    ['2026-12-28', 2026, 53],
    ['2027-01-01', 2026, 53],
    ['2027-01-03', 2026, 53],
    ['2027-01-04', 2027, 1],
    ['2025-12-29', 2026, 1],
  ])('%s is ISO %i-W%i', (day, isoYear, week) => {
    expect(isoWeekOf(date(day))).toEqual({ isoYear, week });
  });

  it('knows weekdays', () => {
    expect(isoWeekday(date('2026-12-07'))).toBe(MONDAY);
    expect(isoWeekday(date('2026-12-13'))).toBe(SUNDAY);
  });

  it('converts Tashkent midnight (UTC+5, no DST) both ways', () => {
    const midnight = startOfLocalDay(date('2026-12-07'), TZ);
    expect(midnight.toISOString()).toBe('2026-12-06T19:00:00.000Z');
    expect(localDateOf(midnight, TZ)).toEqual(date('2026-12-07'));
    expect(localDateOf(new Date('2026-12-06T18:59:59Z'), TZ)).toEqual(
      date('2026-12-06'),
    );
    // Июль — то же смещение: летнего времени нет.
    expect(startOfLocalDay(date('2026-07-06'), TZ).toISOString()).toBe(
      '2026-07-05T19:00:00.000Z',
    );
  });
});

describe('weekly schedule', () => {
  const weekly = rule(BasketFrequency.Week);

  it('starts on the start day itself and keeps it the whole week', () => {
    expect(latest(weekly, '2026-12-07')).toBe('2026-12-07');
    expect(latest(weekly, '2026-12-13')).toBe('2026-12-07');
    expect(next(weekly, '2026-12-07')).toBe('2026-12-14');
  });

  it('looks back to the previous week before the start day', () => {
    const wednesday = rule(BasketFrequency.Week, WEDNESDAY);
    expect(latest(wednesday, '2026-12-08')).toBe('2026-12-02');
    expect(next(wednesday, '2026-12-08')).toBe('2026-12-09');
  });

  it('crosses the ISO year boundary', () => {
    expect(latest(weekly, '2027-01-01')).toBe('2026-12-28');
    expect(next(weekly, '2027-01-01')).toBe('2027-01-04');
    const sunday = rule(BasketFrequency.Week, SUNDAY);
    expect(latest(sunday, '2027-01-02')).toBe('2026-12-27');
  });
});

describe('two-week schedule', () => {
  const biweekly = rule(BasketFrequency.TwoWeeks);

  it('without previous waves behaves like weekly (first wave asap)', () => {
    expect(latest(biweekly, '2026-12-09')).toBe('2026-12-07');
    expect(next(biweekly, '2026-12-09')).toBe('2026-12-14');
  });

  it('keeps the 14-day cycle from the last wave', () => {
    expect(latest(biweekly, '2026-12-16', '2026-12-07')).toBe('2026-12-07');
    expect(latest(biweekly, '2026-12-21', '2026-12-07')).toBe('2026-12-21');
    expect(next(biweekly, '2026-12-08', '2026-12-07')).toBe('2026-12-21');
  });

  it('counts weeks continuously across a 53-week ISO year', () => {
    // 2026-W53 (28 дек) → через 2 недели 2027-W02 (11 янв), хотя у W53 и W02 разная чётность.
    expect(latest(biweekly, '2027-01-11', '2026-12-28')).toBe('2027-01-11');
    expect(latest(biweekly, '2027-01-05', '2026-12-28')).toBe('2026-12-28');
  });

  it('uses a manual wave on another weekday as the anchor week', () => {
    expect(latest(biweekly, '2026-12-14', '2026-12-10')).toBe('2026-12-07');
    expect(next(biweekly, '2026-12-10', '2026-12-10')).toBe('2026-12-21');
  });
});

describe('monthly schedule', () => {
  const monthly = rule(BasketFrequency.Month);

  it('starts on the first start day of the month', () => {
    expect(latest(monthly, '2026-12-07')).toBe('2026-12-07');
    expect(latest(monthly, '2026-12-31')).toBe('2026-12-07');
    expect(next(monthly, '2026-12-07')).toBe('2027-01-04');
  });

  it('rolls back to the previous month before the first start day', () => {
    expect(latest(monthly, '2027-01-03')).toBe('2026-12-07');
    expect(latest(monthly, '2026-12-06')).toBe('2026-11-02');
  });

  it('handles a month that starts on the start day and February', () => {
    expect(latest(monthly, '2027-02-01')).toBe('2027-02-01');
    expect(next(monthly, '2027-01-31')).toBe('2027-02-01');
    expect(next(rule(BasketFrequency.Month, SUNDAY), '2027-02-07')).toBe(
      '2027-03-07',
    );
  });
});
