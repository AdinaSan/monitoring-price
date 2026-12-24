import { AssignmentKind, MarketStatus } from '../../common/enums';
import { lockHolderName } from '../locks/lock-holder-name';
import { AppTaskAction, AppTaskAssignment } from './app-tasks.enums';
import type { AppTaskRecord } from './app-tasks.repository';
import type { AppTask, AppTaskLock, AppTaskProgress } from './dto/app-task.dto';

const WEEK_DIGITS = 2;
const WEEK_PAD = '0';

const EMPTY_PROGRESS: AppTaskProgress = {
  done: 0,
  total: 0,
  attention: 0,
  rework: 0,
};

/** Только просмотр: сбор закончен (оператор, офис или срок волны). */
const READ_ONLY_STATUSES: ReadonlySet<MarketStatus> = new Set([
  MarketStatus.Collected,
  MarketStatus.Approved,
  MarketStatus.NotCollected,
]);

/** Группы сортировки списка: активный маркет, «На доработке», «Не начат», остальные. */
enum SortGroup {
  Active,
  Rework,
  NotStarted,
  Other,
}

/** Номер волны для Mini App и бота: `2026-W51`. */
export function waveLabel(isoYear: number, week: number): string {
  return `${String(isoYear)}-W${String(week).padStart(WEEK_DIGITS, WEEK_PAD)}`;
}

function assignmentOf(record: AppTaskRecord): AppTaskAssignment {
  switch (record.assignmentKind) {
    case AssignmentKind.Permanent:
    case AssignmentKind.Basket:
      return AppTaskAssignment.Permanent;
    case AssignmentKind.OneTime:
      return AppTaskAssignment.OneTime;
    default:
      return AppTaskAssignment.Free;
  }
}

function lockOf(record: AppTaskRecord, operatorId: string): AppTaskLock | null {
  const { lock } = record;
  if (lock === null) {
    return null;
  }
  const isMine = lock.lockedBy === operatorId;
  return {
    is_mine: isMine,
    locked_by_name:
      isMine || record.lockHolderName === null
        ? null
        : lockHolderName(record.lockHolderName),
    locked_at: lock.lockedAt.toISOString(),
    expires_at: lock.expiresAt.toISOString(),
    last_activity_at: lock.lastActivityAt.toISOString(),
  };
}

/** Кнопка карточки: занят другим → на доработке → продолжить → начать → просмотр. */
export function actionOf(
  status: MarketStatus,
  lock: AppTaskLock | null,
): AppTaskAction {
  if (lock !== null && !lock.is_mine) {
    return AppTaskAction.Busy;
  }
  if (status === MarketStatus.Rework) {
    return AppTaskAction.Fix;
  }
  if (READ_ONLY_STATUSES.has(status)) {
    return AppTaskAction.Open;
  }
  if (lock !== null || status === MarketStatus.InProgress) {
    return AppTaskAction.Continue;
  }
  return AppTaskAction.Start;
}

export function toAppTask(
  record: AppTaskRecord,
  progress: AppTaskProgress | undefined,
  operatorId: string,
): AppTask {
  const lock = lockOf(record, operatorId);
  return {
    id: record.id,
    wave: {
      id: record.wave.id,
      number: waveLabel(record.wave.isoYear, record.wave.number),
      starts_at: record.wave.startsAt.toISOString(),
      ends_at: record.wave.endsAt.toISOString(),
    },
    basket: record.basket,
    store: {
      id: record.store.id,
      name: record.store.name,
      chain_name: record.chain.name,
      kind: record.chain.kind,
      address: record.store.address,
    },
    status: record.status,
    progress: progress ?? EMPTY_PROGRESS,
    lock,
    assignment: assignmentOf(record),
    action: actionOf(record.status, lock),
  };
}

function sortGroupOf(task: AppTask): SortGroup {
  if (task.lock?.is_mine === true) {
    return SortGroup.Active;
  }
  if (task.status === MarketStatus.Rework) {
    return SortGroup.Rework;
  }
  return task.status === MarketStatus.NotStarted
    ? SortGroup.NotStarted
    : SortGroup.Other;
}

/** Порядок контракта: группа, срок волны, название маркета. */
export function compareAppTasks(a: AppTask, b: AppTask): number {
  return (
    sortGroupOf(a) - sortGroupOf(b) ||
    a.wave.ends_at.localeCompare(b.wave.ends_at) ||
    a.store.name.localeCompare(b.store.name) ||
    a.id.localeCompare(b.id)
  );
}
