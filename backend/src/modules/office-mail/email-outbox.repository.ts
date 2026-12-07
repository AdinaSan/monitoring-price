import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, isNull, lte } from 'drizzle-orm';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { emailOutbox } from '../../database/schema';

export type NewEmail = Omit<
  typeof emailOutbox.$inferInsert,
  'id' | 'createdAt' | 'attempts' | 'lastError' | 'sentAt' | 'deadAt'
>;
export type PendingEmail = typeof emailOutbox.$inferSelect;

/** Очередь писем офису (BE-4.11). */
@Injectable()
export class EmailOutboxRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  /** Ставит письма; повтор с тем же `dedup_key` пропускается. Возвращает число новых. */
  async insert(
    records: readonly NewEmail[],
    executor: DbExecutor = this.db,
  ): Promise<number> {
    if (records.length === 0) return 0;
    const inserted = await executor
      .insert(emailOutbox)
      .values([...records])
      .onConflictDoNothing({ target: emailOutbox.dedupKey })
      .returning({ id: emailOutbox.id });
    return inserted.length;
  }

  /** Письма, которым пора уйти; параллельный тик другого инстанса их пропустит. */
  due(now: Date, limit: number, tx: DbExecutor): Promise<PendingEmail[]> {
    return tx
      .select()
      .from(emailOutbox)
      .where(
        and(
          isNull(emailOutbox.sentAt),
          isNull(emailOutbox.deadAt),
          lte(emailOutbox.nextAttemptAt, now),
        ),
      )
      .orderBy(asc(emailOutbox.nextAttemptAt))
      .limit(limit)
      .for('update', { skipLocked: true });
  }

  async markSent(id: string, now: Date, tx: DbExecutor): Promise<void> {
    await tx
      .update(emailOutbox)
      .set({ sentAt: now })
      .where(eq(emailOutbox.id, id));
  }

  async markFailed(
    id: string,
    failure: {
      attempts: number;
      error: string;
      nextAttemptAt: Date;
      deadAt: Date | null;
    },
    tx: DbExecutor,
  ): Promise<void> {
    await tx
      .update(emailOutbox)
      .set({
        attempts: failure.attempts,
        lastError: failure.error,
        nextAttemptAt: failure.nextAttemptAt,
        deadAt: failure.deadAt,
      })
      .where(eq(emailOutbox.id, id));
  }
}
