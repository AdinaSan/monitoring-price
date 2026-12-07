import type { AppTask } from '../dto/app-task.dto';
import { appTaskAction, toAppTaskAssignment } from '../domain/app-task-action';
import type {
  TaskHeader,
  TaskProgress,
} from '../queries/task-header.repository';

const WEEK_DIGITS = 2;

/** Номер волны для оператора: `2026-W51`. */
export function waveNumberLabel(isoYear: number, week: number): string {
  return `${String(isoYear)}-W${String(week).padStart(WEEK_DIGITS, '0')}`;
}

/** Активная блокировка: не снята и не истекла (до фоновой очистки истёкшая ещё может лежать). */
export function activeLock(header: TaskHeader, now: Date) {
  const { lock } = header;
  if (lock === null || lock.expiresAt.getTime() <= now.getTime()) {
    return null;
  }
  return lock;
}

export function lockIsMine(
  header: TaskHeader,
  operatorId: string,
  now: Date,
): boolean {
  return activeLock(header, now)?.lockedBy === operatorId;
}

/**
 * `AppTask` по контракту. Локальный маппер: модуль `app-tasks` (BE-3.01) строит тот же объект,
 * после слияния координатор оставит один.
 */
export function toAppTask(
  header: TaskHeader,
  progress: TaskProgress,
  operatorId: string,
  now: Date,
): AppTask {
  const lock = activeLock(header, now);
  const isMine = lock?.lockedBy === operatorId;
  return {
    id: header.task.id,
    wave: {
      id: header.wave.id,
      number: waveNumberLabel(header.wave.isoYear, header.wave.number),
      starts_at: header.wave.startsAt.toISOString(),
      ends_at: header.wave.endsAt.toISOString(),
    },
    basket: header.basket,
    store: {
      id: header.store.id,
      name: header.store.name,
      chain_name: header.chain.name,
      kind: header.chain.kind,
      address: header.store.address,
    },
    status: header.task.status,
    progress,
    lock:
      lock === null
        ? null
        : {
            is_mine: isMine,
            locked_by_name: header.lockedByName,
            locked_at: lock.lockedAt.toISOString(),
            expires_at: lock.expiresAt.toISOString(),
            last_activity_at: lock.lastActivityAt.toISOString(),
          },
    assignment: toAppTaskAssignment(header.task.assignmentKind),
    action: appTaskAction(
      header.task.status,
      lock === null ? null : { isMine },
    ),
  };
}
