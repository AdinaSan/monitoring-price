import { Injectable } from '@nestjs/common';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { addMs } from '../../../common/time/clock';
import type { DbExecutor } from '../../../database/database.types';
import { taskLocks } from '../../../database/schema';

/**
 * Проверка и продление блокировки маркета при записи строки (контракт «Блокировка маркета»):
 * одним UPDATE внутри транзакции записи — активная блокировка задания за этим оператором
 * (`released_at is null`, `expires_at > now`) получает `last_activity_at = now`,
 * `expires_at = now + lock_timeout_minutes`, `reminder_sent_at = null`.
 * Нет такой блокировки (не брал, освободил, истекла, у другого) — 409 `TASK_NOT_LOCKED_BY_YOU`.
 */
export interface LockTouch {
  taskId: string;
  operatorId: string;
  now: Date;
  timeoutMs: number;
}

@Injectable()
export class TaskLockRepository {
  async assertAndTouch(tx: DbExecutor, lock: LockTouch): Promise<void> {
    if (!(await this.touchIfMine(tx, lock))) {
      throw new DomainException(ErrorCode.TASK_NOT_LOCKED_BY_YOU, {
        task_id: lock.taskId,
      });
    }
  }

  /** Продлевает мою активную блокировку; false — её нет (истекла, снята, у другого). */
  async touchIfMine(tx: DbExecutor, lock: LockTouch): Promise<boolean> {
    const touched = await tx
      .update(taskLocks)
      .set({
        lastActivityAt: lock.now,
        expiresAt: addMs(lock.now, lock.timeoutMs),
        reminderSentAt: null,
      })
      .where(
        and(
          eq(taskLocks.taskId, lock.taskId),
          eq(taskLocks.lockedBy, lock.operatorId),
          isNull(taskLocks.releasedAt),
          gt(taskLocks.expiresAt, lock.now),
        ),
      )
      .returning({ id: taskLocks.id });
    return touched.length > 0;
  }

  /** Кто держит активную блокировку маркета сейчас; null — маркет свободен. */
  async activeHolder(
    tx: DbExecutor,
    taskId: string,
    now: Date,
  ): Promise<string | null> {
    const [lock] = await tx
      .select({ lockedBy: taskLocks.lockedBy })
      .from(taskLocks)
      .where(
        and(
          eq(taskLocks.taskId, taskId),
          isNull(taskLocks.releasedAt),
          gt(taskLocks.expiresAt, now),
        ),
      );
    return lock?.lockedBy ?? null;
  }

  /** Оператор хоть раз брал этот маркет (право прислать офлайн-ввод после истечения блокировки). */
  async everHeld(
    tx: DbExecutor,
    taskId: string,
    operatorId: string,
  ): Promise<boolean> {
    const [lock] = await tx
      .select({ id: taskLocks.id })
      .from(taskLocks)
      .where(
        and(eq(taskLocks.taskId, taskId), eq(taskLocks.lockedBy, operatorId)),
      )
      .limit(1);
    return lock !== undefined;
  }
}
