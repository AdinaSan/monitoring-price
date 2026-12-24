import { MarketStatus, WaveStatus } from '../../../common/enums';
import type { LocalDate } from '../../waves/schedule/local-date';
import { compareDates } from '../../waves/schedule/local-date';
import { localDateOf } from '../../waves/schedule/time-zone';

/** Срок сбора — полночь после последнего дня: сам этот день на миг раньше. */
const LAST_MOMENT_MS = 1;

/** Маркет не закончен оператором — в порядке, в котором его стоит открыть первым. */
const UNFINISHED: readonly MarketStatus[] = [
  MarketStatus.NotStarted,
  MarketStatus.Rework,
  MarketStatus.InProgress,
];

/**
 * Статусы, при которых по маркету ещё есть работа. «Утверждено» и «Не собрано» — конечные:
 * закрытый сбор только с такими маркетами на дашборде «сейчас» не нужен.
 */
export const OPEN_STATUSES: readonly MarketStatus[] = [
  ...UNFINISHED,
  MarketStatus.Collected,
];

export interface NowWave {
  id: string;
  status: WaveStatus;
  endsAt: Date;
}

export interface NowTask {
  id: string;
  waveId: string;
  status: MarketStatus;
  sentToApprovalAt: Date | null;
}

export interface NowTarget {
  wave_id: string;
  task_id: string;
}

/**
 * Дней до последнего дня сбора включительно: 0 — последний день сегодня; `null` — сбор уже не идёт
 * (срок прошёл или закрыт досрочно).
 */
export function daysLeft(
  wave: NowWave,
  now: Date,
  timeZone: string,
): number | null {
  if (wave.status === WaveStatus.Closed || wave.endsAt <= now) return null;
  const today: LocalDate = localDateOf(now, timeZone);
  const lastDay = localDateOf(
    new Date(wave.endsAt.getTime() - LAST_MOMENT_MS),
    timeZone,
  );
  return compareDates(lastDay, today);
}

/** Ждёт проверки: собран и ещё не передан на утверждение (как `sendBlock` проверки). */
const awaitsReview = (task: NowTask) =>
  task.status === MarketStatus.Collected && task.sentToApprovalAt === null;

/** Ждёт утверждения: передан и ещё не утверждён (как `approveBlock` проверки). */
const awaitsApproval = (task: NowTask) =>
  task.status !== MarketStatus.Approved && task.sentToApprovalAt !== null;

const target = (task: NowTask | undefined): NowTarget | null =>
  task === undefined ? null : { wave_id: task.waveId, task_id: task.id };

/** Счётчики плиток «Что сделать сегодня»; `tasks` — в порядке показа (ближайший срок первым). */
export function nowCounters(input: {
  tasks: readonly NowTask[];
  /** Строк «Внимание» по заданиям. */
  attention: ReadonlyMap<string, number>;
  /** Дней до срока по сборам (`daysLeft`). */
  deadlines: ReadonlyMap<string, number | null>;
}) {
  const { tasks, attention, deadlines } = input;
  const toReview = tasks.filter(awaitsReview);
  const toApprove = tasks.filter(awaitsApproval);
  const warned = tasks.filter((task) => (attention.get(task.id) ?? 0) > 0);
  const byStatus = UNFINISHED.map((status) =>
    tasks.filter((task) => task.status === status),
  );
  const unfinished = byStatus.flat();
  const count = (status: MarketStatus) =>
    unfinished.filter((task) => task.status === status).length;
  const withDeadline = (value: number | null) =>
    unfinished.filter((task) => deadlines.get(task.waveId) === value).length;
  return {
    to_review: { tasks: toReview.length, first: target(toReview[0]) },
    to_approve: { tasks: toApprove.length, first: target(toApprove[0]) },
    attention: {
      rows: warned.reduce(
        (sum, task) => sum + (attention.get(task.id) ?? 0),
        0,
      ),
      tasks: warned.length,
      first: target(warned.find(awaitsReview) ?? warned[0]),
    },
    collecting: {
      tasks: unfinished.length,
      not_started: count(MarketStatus.NotStarted),
      in_progress: count(MarketStatus.InProgress),
      rework: count(MarketStatus.Rework),
      due_today: withDeadline(0),
      overdue: withDeadline(null),
      first: target(unfinished[0]),
    },
  };
}
