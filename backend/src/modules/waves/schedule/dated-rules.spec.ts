import { BasketFrequency } from '../../../common/enums';
import { latestDatedStart, nextDatedStart } from './dated-rules';
import { formatLocalDate, type LocalDate, parseLocalDate } from './local-date';
import { dueWindow, type PlanningInput, previewWindow } from './wave-window';

const TZ = 'Asia/Tashkent';
const START = '2026-12-24';
const DAYS = 3;

const text = (value: LocalDate | null) =>
  value === null ? null : formatLocalDate(value);
const rule = (frequency: BasketFrequency, start = START) => ({
  frequency,
  startDate: parseLocalDate(start),
});
const latest = (frequency: BasketFrequency, on: string, start?: string) =>
  text(latestDatedStart(rule(frequency, start), parseLocalDate(on)));
const next = (frequency: BasketFrequency, on: string, start?: string) =>
  text(nextDatedStart(rule(frequency, start), parseLocalDate(on)));

describe('dated rules', () => {
  it('has no start before the chosen date and starts exactly on it', () => {
    for (const frequency of Object.values(BasketFrequency)) {
      expect(latest(frequency, '2026-12-23')).toBeNull();
      expect(next(frequency, '2026-12-23')).toBe(START);
      expect(latest(frequency, START)).toBe(START);
    }
  });

  it('repeats every 7 and 14 days from the start date, across the year', () => {
    expect(latest(BasketFrequency.Week, '2027-01-06')).toBe('2026-12-31');
    expect(next(BasketFrequency.Week, '2027-01-06')).toBe('2027-01-07');
    expect(latest(BasketFrequency.TwoWeeks, '2027-01-06')).toBe(START);
    expect(next(BasketFrequency.TwoWeeks, '2027-01-06')).toBe('2027-01-07');
  });

  it('repeats on the same day of the month; short months use their last day', () => {
    const start = '2027-01-31';
    expect(next(BasketFrequency.Month, start, start)).toBe('2027-02-28');
    expect(next(BasketFrequency.Month, '2027-02-28', start)).toBe('2027-03-31');
    expect(latest(BasketFrequency.Month, '2027-03-30', start)).toBe(
      '2027-02-28',
    );
  });

  it('never repeats a one-off wave', () => {
    expect(next(BasketFrequency.Once, START)).toBeNull();
    expect(latest(BasketFrequency.Once, '2027-06-01')).toBe(START);
  });
});

describe('waves by dates', () => {
  const once: PlanningInput = {
    rule: { ...rule(BasketFrequency.Once), startWeekday: 4 },
    collectionDays: DAYS,
    lastWave: null,
  };
  const at = (iso: string) => new Date(`${iso}+05:00`);

  it('collects through the end date inclusive and finishes after it', () => {
    const window = dueWindow(once, at('2026-12-26T23:59:00'), TZ);
    expect(window?.startsAt).toEqual(at('2026-12-24T00:00:00'));
    expect(window?.endsAt).toEqual(at('2026-12-27T00:00:00'));
    expect(dueWindow(once, at('2026-12-27T00:00:00'), TZ)).toBeNull();
    expect(previewWindow(once, at('2026-12-27T00:00:00'), TZ)).toBeNull();
  });

  it('previews a future start and nothing once the wave exists', () => {
    const before = at('2026-12-20T10:00:00');
    expect(previewWindow(once, before, TZ)).toMatchObject({ dueNow: false });
    const lastWave = {
      isoYear: 2026,
      week: 52,
      startsAt: at('2026-12-24T00:00:00'),
    };
    expect(
      previewWindow({ ...once, lastWave }, at('2026-12-25T10:00:00'), TZ),
    ).toBeNull();
  });

  it('skips a repeat that falls on a week that already has a wave', () => {
    const weekly: PlanningInput = {
      ...once,
      rule: { ...rule(BasketFrequency.Week), startWeekday: 4 },
      lastWave: {
        isoYear: 2026,
        week: 52,
        startsAt: at('2026-12-21T10:00:00'),
      },
    };
    const preview = previewWindow(weekly, at('2026-12-22T10:00:00'), TZ);
    expect(text(preview?.window.startDate ?? null)).toBe('2026-12-31');
  });
});
