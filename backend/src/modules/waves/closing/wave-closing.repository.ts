import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, inArray, isNull, lte, sql } from 'drizzle-orm';
import {
  LockReleaseReason,
  MarketStatus,
  WaveCloseReason,
  WaveStatus,
} from '../../../common/enums';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database, DbExecutor } from '../../../database/database.types';
import { taskLocks, tasks, waves } from '../../../database/schema';

export type WaveRow = typeof waves.$inferSelect;

/** Задание, сменившее статус при закрытии волны: кому отправить уведомление и событие. */
export interface AutoFinishedTask {
  taskId: string;
  regionId: string;
  operatorId: string | null;
}

/** Блокировка, снятая закрытием волны (`wave_closed`). */
export interface WaveClosedLock {
  taskId: string;
  operatorId: string;
}

export interface AutoFinishResult {
  finished: AutoFinishedTask[];
  released: WaveClosedLock[];
}

const nextVersion = sql`${tasks.version} + 1`;

/** Переходы статусов при закрытии волны (BE-2.14). Все методы — внутри одной транзакции. */
@Injectable()
export class WaveClosingRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  /** Активные волны со сроком не позже `now` — по порядку срока. */
  async expiredWaveIds(now: Date): Promise<string[]> {
    const rows = await this.db
      .select({ id: waves.id })
      .from(waves)
      .where(and(eq(waves.status, WaveStatus.Active), lte(waves.endsAt, now)))
      .orderBy(asc(waves.endsAt));
    return rows.map((row) => row.id);
  }

  async lockWave(tx: DbExecutor, waveId: string): Promise<WaveRow | undefined> {
    const [wave] = await tx
      .select()
      .from(waves)
      .where(eq(waves.id, waveId))
      .for('update');
    return wave;
  }

  /** «Не начат» → «Не собрано» (Q-08); возвращает эти задания. */
  markNotCollected(
    tx: DbExecutor,
    waveId: string,
  ): Promise<AutoFinishedTask[]> {
    return tx
      .update(tasks)
      .set({ status: MarketStatus.NotCollected, version: nextVersion })
      .where(
        and(
          eq(tasks.waveId, waveId),
          eq(tasks.status, MarketStatus.NotStarted),
        ),
      )
      .returning({
        taskId: tasks.id,
        regionId: tasks.regionId,
        operatorId: tasks.operatorId,
      });
  }

  /**
   * «В работе» → «Собрано» (автозавершение, Q-08): собравшим считается держатель блокировки
   * (или назначенный оператор), блокировка снимается с причиной `wave_closed`.
   * Внесённые строки остаются как есть и уходят на проверку.
   */
  async autoFinish(
    tx: DbExecutor,
    waveId: string,
    at: Date,
  ): Promise<AutoFinishResult> {
    const lockHolder = tx
      .select({ lockedBy: taskLocks.lockedBy })
      .from(taskLocks)
      .where(and(eq(taskLocks.taskId, tasks.id), isNull(taskLocks.releasedAt)))
      .limit(1);
    const finished = await tx
      .update(tasks)
      .set({
        status: MarketStatus.Collected,
        collectedAt: at,
        collectedBy: sql`coalesce((${lockHolder}), ${tasks.operatorId})`,
        version: nextVersion,
      })
      .where(
        and(
          eq(tasks.waveId, waveId),
          eq(tasks.status, MarketStatus.InProgress),
        ),
      )
      .returning({
        taskId: tasks.id,
        regionId: tasks.regionId,
        operatorId: tasks.collectedBy,
      });
    if (finished.length === 0) {
      return { finished, released: [] };
    }
    const released = await tx
      .update(taskLocks)
      .set({ releasedAt: at, releaseReason: LockReleaseReason.WaveClosed })
      .where(
        and(
          inArray(
            taskLocks.taskId,
            finished.map((task) => task.taskId),
          ),
          isNull(taskLocks.releasedAt),
        ),
      )
      .returning({ taskId: taskLocks.taskId, operatorId: taskLocks.lockedBy });
    return { finished, released };
  }

  /** Новый срок сбора идущей волны. */
  async setEndsAt(
    tx: DbExecutor,
    waveId: string,
    endsAt: Date,
    actorId: string,
  ): Promise<void> {
    await tx
      .update(waves)
      .set({ endsAt, updatedBy: actorId })
      .where(eq(waves.id, waveId));
  }

  async closeWave(
    tx: DbExecutor,
    waveId: string,
    close: { at: Date; reason: WaveCloseReason; closedBy: string | null },
  ): Promise<void> {
    await tx
      .update(waves)
      .set({
        status: WaveStatus.Closed,
        closedAt: close.at,
        closeReason: close.reason,
        closedBy: close.closedBy,
        updatedBy: close.closedBy,
      })
      .where(eq(waves.id, waveId));
  }
}
