import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import type { Locale } from '../../common/constants/locale.constants';
import { type BotOutboxType, UserStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import {
  baskets,
  botOutbox,
  stores,
  tasks,
  users,
  waves,
} from '../../database/schema';

export interface OutboxRecipient {
  userId: string;
  telegramId: number;
  language: Locale;
}

export interface NewOutboxRecord {
  type: BotOutboxType;
  userId: string;
  dedupKey: string;
  telegramId: number;
  language: Locale;
  payload: Record<string, unknown>;
}

export type PendingOutboxRecord = typeof botOutbox.$inferSelect;

/** Чтение и запись outbox бота (BE-3.11) и отметка «бот заблокирован». */
@Injectable()
export class BotOutboxRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  /** Кому слать: активный оператор с привязанным Telegram, не заблокировавший бота. */
  async recipients(userIds: readonly string[]): Promise<OutboxRecipient[]> {
    if (userIds.length === 0) {
      return [];
    }
    const rows = await this.db
      .select({
        userId: users.id,
        telegramId: users.telegramId,
        language: users.locale,
      })
      .from(users)
      .where(
        and(
          inArray(users.id, [...userIds]),
          eq(users.status, UserStatus.Active),
          isNotNull(users.telegramId),
          isNull(users.botBlockedAt),
        ),
      );
    return rows.flatMap((row) =>
      row.telegramId === null
        ? []
        : [
            {
              userId: row.userId,
              telegramId: row.telegramId,
              language: row.language,
            },
          ],
    );
  }

  async waveSummary(waveId: string) {
    const [row] = await this.db
      .select({
        isoYear: waves.isoYear,
        number: waves.number,
        endsAt: waves.endsAt,
        basketName: baskets.name,
      })
      .from(waves)
      .innerJoin(baskets, eq(baskets.id, waves.basketId))
      .where(eq(waves.id, waveId));
    return row;
  }

  async taskStores(taskIds: readonly string[]) {
    if (taskIds.length === 0) {
      return [];
    }
    return this.db
      .select({ taskId: tasks.id, storeName: stores.name })
      .from(tasks)
      .innerJoin(stores, eq(stores.id, tasks.storeId))
      .where(inArray(tasks.id, [...taskIds]))
      .orderBy(asc(stores.name));
  }

  async storeNameOfTask(taskId: string): Promise<string | null> {
    const [row] = await this.db
      .select({ name: stores.name })
      .from(tasks)
      .innerJoin(stores, eq(stores.id, tasks.storeId))
      .where(eq(tasks.id, taskId));
    return row?.name ?? null;
  }

  /** Повторная постановка того же уведомления (тот же `dedup_key`) ничего не меняет. */
  async enqueue(
    records: readonly NewOutboxRecord[],
    executor: DbExecutor = this.db,
  ): Promise<number> {
    if (records.length === 0) {
      return 0;
    }
    const inserted = await executor
      .insert(botOutbox)
      .values([...records])
      .onConflictDoNothing({ target: botOutbox.dedupKey })
      .returning({ id: botOutbox.id });
    return inserted.length;
  }

  /** Ждут выгрузки; `SKIP LOCKED` — несколько инстансов не выгружают одну запись дважды. */
  pending(limit: number, tx: DbExecutor): Promise<PendingOutboxRecord[]> {
    return tx
      .select()
      .from(botOutbox)
      .where(and(isNull(botOutbox.publishedAt), isNull(botOutbox.deadAt)))
      .orderBy(asc(botOutbox.createdAt))
      .limit(limit)
      .for('update', { skipLocked: true });
  }

  async markPublished(id: string, entryId: string, at: Date, tx: DbExecutor) {
    await tx
      .update(botOutbox)
      .set({ publishedAt: at, streamEntryId: entryId, lastError: null })
      .where(eq(botOutbox.id, id));
  }

  async markFailed(
    id: string,
    error: string,
    deadAt: Date | null,
    tx: DbExecutor,
  ) {
    await tx
      .update(botOutbox)
      .set({
        attempts: sql`${botOutbox.attempts} + 1`,
        lastError: error,
        deadAt,
      })
      .where(eq(botOutbox.id, id));
  }

  /** `at = null` — снять отметку. Возвращает false, если такого Telegram-аккаунта нет. */
  async setBotBlocked(telegramId: number, at: Date | null): Promise<boolean> {
    const updated = await this.db
      .update(users)
      .set({ botBlockedAt: at })
      .where(eq(users.telegramId, telegramId))
      .returning({ id: users.id });
    return updated.length > 0;
  }
}
