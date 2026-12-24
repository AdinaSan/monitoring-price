import { BasketFrequency } from '../../../common/enums';
import { MS_PER_MINUTE } from '../../../common/time/clock';
import {
  dueWindow,
  manualWindow,
  type PlanningInput,
  previewWindow,
} from './wave-window';

const TZ = 'Asia/Tashkent';
const WEEKLY_DAYS = 3;
const MONDAY = 1;

const weekly: PlanningInput = {
  rule: { frequency: BasketFrequency.Week, startWeekday: MONDAY },
  collectionDays: WEEKLY_DAYS,
  lastWave: null,
};

const at = (iso: string) => new Date(iso);

describe('dueWindow', () => {
  it('is due at Monday 00:05 Tashkent with number = ISO week of the start', () => {
    const window = dueWindow(weekly, at('2026-12-07T00:05:00+05:00'), TZ);
    expect(window).toMatchObject({ isoYear: 2026, week: 50 });
    expect(window?.startsAt.toISOString()).toBe('2026-12-06T19:00:00.000Z');
    expect(window?.endsAt.toISOString()).toBe('2026-12-09T19:00:00.000Z');
  });

  it('is not due on Sunday 23:59 (previous period already closed)', () => {
    const lastWave = {
      startsAt: at('2026-11-30T00:00:00+05:00'),
    };
    expect(
      dueWindow({ ...weekly, lastWave }, at('2026-12-06T23:59:00+05:00'), TZ),
    ).toBeNull();
  });

  it('is not due when the wave of this period exists', () => {
    const lastWave = {
      startsAt: at('2026-12-07T00:00:00+05:00'),
    };
    expect(
      dueWindow({ ...weekly, lastWave }, at('2026-12-08T10:00:00+05:00'), TZ),
    ).toBeNull();
  });

  it('is due on its start day although a manual wave ran before the planned start (Q-61)', () => {
    const lastWave = { startsAt: at('2026-12-05T10:00:00+05:00') };
    const window = dueWindow(
      { ...weekly, lastWave },
      at('2026-12-07T08:00:00+05:00'),
      TZ,
    );
    expect(window?.startsAt.toISOString()).toBe('2026-12-06T19:00:00.000Z');
  });

  it('is not due when a manual wave started after the planned start of this period', () => {
    const lastWave = { startsAt: at('2026-12-08T09:00:00+05:00') };
    expect(
      dueWindow({ ...weekly, lastWave }, at('2026-12-08T10:00:00+05:00'), TZ),
    ).toBeNull();
  });

  it('catches up a missed start while the collection window is open', () => {
    expect(
      dueWindow(weekly, at('2026-12-09T23:59:00+05:00'), TZ),
    ).not.toBeNull();
    expect(dueWindow(weekly, at('2026-12-10T00:00:00+05:00'), TZ)).toBeNull();
  });

  it('numbers a wave starting on 28 Dec 2026 as 2026-W53', () => {
    const window = dueWindow(weekly, at('2026-12-28T00:01:00+05:00'), TZ);
    expect(window).toMatchObject({ isoYear: 2026, week: 53 });
  });
});

describe('manualWindow and previewWindow', () => {
  it('starts a manual wave now and ends it N local days later at midnight', () => {
    const now = at('2026-12-10T15:30:00+05:00');
    const window = manualWindow(now, WEEKLY_DAYS, TZ);
    expect(window.startsAt).toEqual(now);
    expect(window.endsAt.toISOString()).toBe('2026-12-12T19:00:00.000Z');
    expect(window).toMatchObject({ isoYear: 2026, week: 50 });
  });

  it('previews the current period when it is still due, else the next one', () => {
    const monday = at('2026-12-07T00:00:00+05:00');
    expect(previewWindow(weekly, monday, TZ)?.dueNow).toBe(true);
    const lastWave = { startsAt: monday };
    const preview = previewWindow(
      { ...weekly, lastWave },
      new Date(monday.getTime() + MS_PER_MINUTE),
      TZ,
    );
    expect(preview?.dueNow).toBe(false);
    expect(preview?.window.startsAt.toISOString()).toBe(
      '2026-12-13T19:00:00.000Z',
    );
  });
});
