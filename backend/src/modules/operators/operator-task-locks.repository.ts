import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { LockReleaseReason } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { taskLocks, tasks } from '../../database/schema';

export interface ReleasedLock {
  lockId: string;
  taskId: string;
  /** Волна и регион задания — для события `task.released` после коммита. */
  waveId: string;
  regionId: string;
}

/**
 * Освобождение маркета при отвязке оператора (BE-1.14; ТЗ §11 «Доступ отключён офисом»):
 * блокировка закрывается (`released_at`, причина `operator_disabled`, кто снял), строки и визит
 * остаются в истории. Сами блокировки ведёт модуль сбора (S3); здесь — только этот переход.
 */
@Injectable()
export class OperatorTaskLocksRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** Закрыть активную блокировку оператора (она одна — уникальный индекс); `null` — не было. */
  async releaseActive(
    operatorId: string,
    releasedAt: Date,
    releasedBy: string,
    executor: DbExecutor = this.db,
  ): Promise<ReleasedLock | null> {
    const [row] = await executor
      .update(taskLocks)
      .set({
        releasedAt,
        releaseReason: LockReleaseReason.OperatorDisabled,
        releasedBy,
      })
      .where(
        and(eq(taskLocks.lockedBy, operatorId), isNull(taskLocks.releasedAt)),
      )
      .returning({ lockId: taskLocks.id, taskId: taskLocks.taskId });
    if (row === undefined) {
      return null;
    }
    const [task] = await executor
      .select({ waveId: tasks.waveId, regionId: tasks.regionId })
      .from(tasks)
      .where(eq(tasks.id, row.taskId));
    if (task === undefined) {
      throw new Error(`Task ${row.taskId} of lock ${row.lockId} is missing`);
    }
    return { ...row, ...task };
  }
}
