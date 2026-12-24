import { MarketStatus, WaveStatus } from '../../../common/enums';
import { daysLeft, nowCounters, type NowTask } from './now-counters';

const TZ = 'Asia/Tashkent';
const NOW = new Date('2026-12-23T07:00:00Z');
const SENT_AT = new Date('2026-12-22T10:00:00Z');

const wave = (endsAt: string, status = WaveStatus.Active) => ({
  id: 'w',
  status,
  endsAt: new Date(endsAt),
});
const task = (
  id: string,
  waveId: string,
  status: MarketStatus,
  sentToApprovalAt: Date | null = null,
): NowTask => ({ id, waveId, status, sentToApprovalAt });

describe('daysLeft', () => {
  it('counts calendar days in Tashkent to the last collection day', () => {
    expect(daysLeft(wave('2026-12-23T19:00:00Z'), NOW, TZ)).toBe(0);
    expect(daysLeft(wave('2026-12-24T19:00:00Z'), NOW, TZ)).toBe(1);
    // 01:00 24 декабря в Ташкенте — 23-е по UTC: последний день уже сегодня.
    const night = new Date('2026-12-23T20:00:00Z');
    expect(daysLeft(wave('2026-12-24T19:00:00Z'), night, TZ)).toBe(0);
  });

  it('is null when the deadline passed or the collection was closed early', () => {
    expect(daysLeft(wave('2026-12-23T07:00:00Z'), NOW, TZ)).toBeNull();
    expect(
      daysLeft(wave('2026-12-30T19:00:00Z', WaveStatus.Closed), NOW, TZ),
    ).toBeNull();
  });
});

describe('nowCounters', () => {
  const tasks = [
    task('old-rework', 'old', MarketStatus.Rework),
    task('old-lost', 'old', MarketStatus.NotCollected),
    task('running', 'today', MarketStatus.InProgress),
    task('sent', 'today', MarketStatus.Collected, SENT_AT),
    task('ready', 'today', MarketStatus.Collected),
    task('done', 'today', MarketStatus.Approved, SENT_AT),
    task('fresh', 'later', MarketStatus.NotStarted),
    task('ready-2', 'later', MarketStatus.Collected),
  ];
  const deadlines = new Map([
    ['old', null],
    ['today', 0],
    ['later', 2],
  ]);

  it('splits collected markets by "sent to approval"; approved ones wait for nothing', () => {
    const result = nowCounters({ tasks, attention: new Map(), deadlines });
    expect(result.to_review).toEqual({
      tasks: 2,
      first: { wave_id: 'today', task_id: 'ready' },
    });
    expect(result.to_approve).toEqual({
      tasks: 1,
      first: { wave_id: 'today', task_id: 'sent' },
    });
  });

  it('counts unfinished markets with deadlines and opens a not started one first', () => {
    const { collecting } = nowCounters({
      tasks,
      attention: new Map(),
      deadlines,
    });
    expect(collecting).toEqual({
      tasks: 3,
      not_started: 1,
      in_progress: 1,
      rework: 1,
      due_today: 1,
      overdue: 1,
      first: { wave_id: 'later', task_id: 'fresh' },
    });
  });

  it('sums attention rows and prefers a market that can be reviewed now', () => {
    const attention = new Map([
      ['running', 2],
      ['ready', 3],
    ]);
    expect(nowCounters({ tasks, attention, deadlines }).attention).toEqual({
      rows: 5,
      tasks: 2,
      first: { wave_id: 'today', task_id: 'ready' },
    });
    expect(
      nowCounters({ tasks, attention: new Map([['running', 1]]), deadlines })
        .attention.first,
    ).toEqual({ wave_id: 'today', task_id: 'running' });
  });

  it('has no targets when there is nothing to do', () => {
    const result = nowCounters({
      tasks: [],
      attention: new Map(),
      deadlines: new Map(),
    });
    expect(result.to_review).toEqual({ tasks: 0, first: null });
    expect(result.attention).toEqual({ rows: 0, tasks: 0, first: null });
    expect(result.collecting.first).toBeNull();
  });
});
