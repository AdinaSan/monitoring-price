import { Inject, Injectable } from '@nestjs/common';
import { and, eq, lte } from 'drizzle-orm';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { idempotencyKeys } from '../../database/schema';

export type IdempotencyRecord = typeof idempotencyKeys.$inferSelect;

export interface IdempotencyClaim {
  userId: string;
  key: string;
  method: string;
  path: string;
  hash: string;
  now: Date;
  expiresAt: Date;
}

export interface IdempotencyResult {
  status: number;
  body: unknown;
  completedAt: Date;
}

/** Таблица `idempotency_keys`: захват ключа, сохранённый ответ, удаление. */
@Injectable()
export class IdempotencyRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  /**
   * Захват ключа отдельным коротким запросом (вне бизнес-транзакции): запись «выполняется»
   * сразу видна параллельному повтору. `undefined` — ключ уже занят.
   */
  async claim(claim: IdempotencyClaim): Promise<string | undefined> {
    const [row] = await this.db
      .insert(idempotencyKeys)
      .values({
        userId: claim.userId,
        key: claim.key,
        requestMethod: claim.method,
        requestPath: claim.path,
        requestHash: claim.hash,
        createdAt: claim.now,
        expiresAt: claim.expiresAt,
      })
      .onConflictDoNothing({
        target: [idempotencyKeys.userId, idempotencyKeys.key],
      })
      .returning({ id: idempotencyKeys.id });
    return row?.id;
  }

  async find(
    userId: string,
    key: string,
  ): Promise<IdempotencyRecord | undefined> {
    const [row] = await this.db
      .select()
      .from(idempotencyKeys)
      .where(
        and(eq(idempotencyKeys.userId, userId), eq(idempotencyKeys.key, key)),
      );
    return row;
  }

  /** Ответ сохраняется в той же транзакции, что и бизнес-изменение. */
  async complete(
    tx: DbExecutor,
    id: string,
    result: IdempotencyResult,
  ): Promise<void> {
    await tx
      .update(idempotencyKeys)
      .set({
        responseStatus: result.status,
        responseBody: result.body,
        completedAt: result.completedAt,
      })
      .where(eq(idempotencyKeys.id, id));
  }

  async delete(id: string): Promise<void> {
    await this.db.delete(idempotencyKeys).where(eq(idempotencyKeys.id, id));
  }

  /** Очистка истёкших ключей; возвращает число удалённых. */
  async deleteExpired(now: Date): Promise<number> {
    const rows = await this.db
      .delete(idempotencyKeys)
      .where(lte(idempotencyKeys.expiresAt, now))
      .returning({ id: idempotencyKeys.id });
    return rows.length;
  }
}
