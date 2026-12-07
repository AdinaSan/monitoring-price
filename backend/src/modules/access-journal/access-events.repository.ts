import { Inject, Injectable } from '@nestjs/common';
import { and, count, desc, eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { AccessEventType } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { accessEvents, users } from '../../database/schema';

export type NewAccessEventRow = typeof accessEvents.$inferInsert;
export type AccessEventRow = typeof accessEvents.$inferSelect;

export interface AccessEventPageFilter {
  userId: string;
  limit: number;
  offset: number;
}

const actors = alias(users, 'actor');

/** Журнал доступа операторов (только добавление). */
@Injectable()
export class AccessEventsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async insert(
    event: NewAccessEventRow,
    executor: DbExecutor = this.db,
  ): Promise<void> {
    await executor.insert(accessEvents).values(event);
  }

  /** События пользователя, новые первыми, с именем сотрудника офиса. */
  async page(filter: AccessEventPageFilter) {
    const where = eq(accessEvents.userId, filter.userId);
    const [items, [total]] = await Promise.all([
      this.db
        .select({ event: accessEvents, actorFullName: actors.fullName })
        .from(accessEvents)
        .leftJoin(actors, eq(actors.id, accessEvents.actorId))
        .where(where)
        .orderBy(desc(accessEvents.createdAt), desc(accessEvents.id))
        .limit(filter.limit)
        .offset(filter.offset),
      this.db.select({ value: count() }).from(accessEvents).where(where),
    ]);
    return { items, total: total?.value ?? 0 };
  }

  /** Было ли уже такое событие по приглашению от этого Telegram-аккаунта (повтор запроса бота). */
  async exists(
    invitationId: string,
    event: AccessEventType,
    telegramId: number,
    executor: DbExecutor = this.db,
  ): Promise<boolean> {
    const [row] = await executor
      .select({ id: accessEvents.id })
      .from(accessEvents)
      .where(
        and(
          eq(accessEvents.invitationId, invitationId),
          eq(accessEvents.event, event),
          eq(accessEvents.telegramId, telegramId),
        ),
      )
      .limit(1);
    return row !== undefined;
  }
}
