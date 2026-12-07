import { Inject, Injectable } from '@nestjs/common';
import { and, asc, desc, eq, gt, isNull, lte, ne, sql } from 'drizzle-orm';
import {
  type AssignmentKind,
  type LockReleaseReason,
  type MarketStatus,
  RowStatus,
} from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { taskLocks, taskRows, tasks } from '../../database/schema';

export type LockRow = typeof taskLocks.$inferSelect;

export interface NewLock {
  taskId: string;
  lockedBy: string;
  at: Date;
  expiresAt: Date;
}

export interface LockClosing {
  at: Date;
  reason: LockReleaseReason;
  /** Сотрудник офиса, снявший блокировку; null — оператор или система. */
  by: string | null;
}

/** Задание под блокировкой строки: что нужно, чтобы решить судьбу статуса при освобождении. */
export interface TaskForRelease {
  id: string;
  waveId: string;
  regionId: string;
  status: MarketStatus;
  assignmentKind: AssignmentKind | null;
}

export interface DueReminder {
  lockId: string;
  taskId: string;
  operatorId: string;
  expiresAt: Date;
}

const nextVersion = sql`${tasks.version} + 1`;

/**
 * Блокировки маркетов (`task_locks`, BE-3.02, BE-3.03). Активная — `released_at is null`;
 * частичные уникальные индексы — последняя страховка от гонок (один держатель на маркет,
 * один маркет на оператора). Методы с `tx` вызываются внутри транзакции вызывающего.
 */
@Injectable()
export class TaskLocksRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  async activeForTask(
    tx: DbExecutor,
    taskId: string,
  ): Promise<LockRow | undefined> {
    const [row] = await tx
      .select()
      .from(taskLocks)
      .where(and(eq(taskLocks.taskId, taskId), isNull(taskLocks.releasedAt)))
      .for('update');
    return row;
  }

  async activeForOperator(
    tx: DbExecutor,
    operatorId: string,
  ): Promise<LockRow | undefined> {
    const [row] = await tx
      .select()
      .from(taskLocks)
      .where(
        and(eq(taskLocks.lockedBy, operatorId), isNull(taskLocks.releasedAt)),
      )
      .for('update');
    return row;
  }

  async byId(tx: DbExecutor, lockId: string): Promise<LockRow | undefined> {
    const [row] = await tx
      .select()
      .from(taskLocks)
      .where(eq(taskLocks.id, lockId))
      .for('update');
    return row;
  }

  /** Последняя блокировка задания (активная или нет) — для идемпотентного `release`. */
  async latestForTask(
    tx: DbExecutor,
    taskId: string,
  ): Promise<LockRow | undefined> {
    const [row] = await tx
      .select()
      .from(taskLocks)
      .where(eq(taskLocks.taskId, taskId))
      .orderBy(desc(taskLocks.lockedAt), desc(taskLocks.id))
      .limit(1);
    return row;
  }

  async insert(tx: DbExecutor, lock: NewLock): Promise<LockRow> {
    const [row] = await tx
      .insert(taskLocks)
      .values({
        taskId: lock.taskId,
        lockedBy: lock.lockedBy,
        lockedAt: lock.at,
        lastActivityAt: lock.at,
        expiresAt: lock.expiresAt,
      })
      .returning();
    if (row === undefined) {
      throw new Error('Lock insert returned no row');
    }
    return row;
  }

  /** Активность: сдвинуть срок и сбросить напоминание. */
  async touch(
    tx: DbExecutor,
    lockId: string,
    at: Date,
    expiresAt: Date,
  ): Promise<LockRow | undefined> {
    const [row] = await tx
      .update(taskLocks)
      .set({ lastActivityAt: at, expiresAt, reminderSentAt: null })
      .where(and(eq(taskLocks.id, lockId), isNull(taskLocks.releasedAt)))
      .returning();
    return row;
  }

  /** Закрыть блокировку, если она ещё активна; `undefined` — уже закрыта кем-то другим. */
  async close(
    tx: DbExecutor,
    lockId: string,
    closing: LockClosing,
  ): Promise<LockRow | undefined> {
    const [row] = await tx
      .update(taskLocks)
      .set({
        releasedAt: closing.at,
        releaseReason: closing.reason,
        releasedBy: closing.by,
      })
      .where(and(eq(taskLocks.id, lockId), isNull(taskLocks.releasedAt)))
      .returning();
    return row;
  }

  async taskForRelease(
    tx: DbExecutor,
    taskId: string,
  ): Promise<TaskForRelease | undefined> {
    const [row] = await tx
      .select({
        id: tasks.id,
        waveId: tasks.waveId,
        regionId: tasks.regionId,
        status: tasks.status,
        assignmentKind: tasks.assignmentKind,
      })
      .from(tasks)
      .where(eq(tasks.id, taskId))
      .for('update');
    return row;
  }

  /** Есть ли в задании хоть одна отмеченная строка (не «Не отмечено»). */
  async hasEnteredRows(tx: DbExecutor, taskId: string): Promise<boolean> {
    const [row] = await tx
      .select({ id: taskRows.id })
      .from(taskRows)
      .where(
        and(
          eq(taskRows.taskId, taskId),
          ne(taskRows.status, RowStatus.NotMarked),
        ),
      )
      .limit(1);
    return row !== undefined;
  }

  /** После освобождения: «В работе» без данных → «Не начат», свободный выбор → снова свободен. */
  async resetTask(
    tx: DbExecutor,
    taskId: string,
    change: { status: MarketStatus; unassign: boolean },
  ): Promise<void> {
    await tx
      .update(tasks)
      .set({
        status: change.status,
        version: nextVersion,
        ...(change.unassign ? { operatorId: null, assignmentKind: null } : {}),
      })
      .where(eq(tasks.id, taskId));
  }

  /** Активные блокировки со сроком не позже `now` (по порядку срока). */
  async expiredIds(now: Date, limit: number): Promise<string[]> {
    const rows = await this.db
      .select({ id: taskLocks.id })
      .from(taskLocks)
      .where(and(isNull(taskLocks.releasedAt), lte(taskLocks.expiresAt, now)))
      .orderBy(asc(taskLocks.expiresAt))
      .limit(limit);
    return rows.map((row) => row.id);
  }

  /**
   * Отметить напоминание у блокировок, которым до срока осталось не больше окна
   * (`now < expires_at ≤ remindFrom`), и вернуть их. Один UPDATE — напоминание уходит
   * ровно один раз даже при параллельных тиках нескольких инстансов.
   */
  async markReminders(now: Date, until: Date): Promise<DueReminder[]> {
    return this.db
      .update(taskLocks)
      .set({ reminderSentAt: now })
      .where(
        and(
          isNull(taskLocks.releasedAt),
          isNull(taskLocks.reminderSentAt),
          gt(taskLocks.expiresAt, now),
          lte(taskLocks.expiresAt, until),
        ),
      )
      .returning({
        lockId: taskLocks.id,
        taskId: taskLocks.taskId,
        operatorId: taskLocks.lockedBy,
        expiresAt: taskLocks.expiresAt,
      });
  }
}
