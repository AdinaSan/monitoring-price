import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { InvitationStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { invitations, users } from '../../database/schema';

export type InvitationRow = typeof invitations.$inferSelect;
export type NewInvitationRow = typeof invitations.$inferInsert;

export interface InvitationRetirement {
  status: InvitationStatus.Revoked | InvitationStatus.Expired;
  at: Date;
  by: string | null;
}

/** Ссылки-приглашения: токен хранится только как хеш (BE-1.11). */
@Injectable()
export class InvitationsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async insert(
    invitation: NewInvitationRow,
    executor: DbExecutor = this.db,
  ): Promise<InvitationRow> {
    const [row] = await executor
      .insert(invitations)
      .values(invitation)
      .returning();
    if (!row) {
      throw new Error('Invitation insert returned no row');
    }
    return row;
  }

  /** Действующие (status = active) приглашения пользователя, строки блокируются до конца транзакции. */
  lockActiveForUser(
    userId: string,
    executor: DbExecutor = this.db,
  ): Promise<InvitationRow[]> {
    return executor
      .select()
      .from(invitations)
      .where(
        and(
          eq(invitations.userId, userId),
          eq(invitations.status, InvitationStatus.Active),
        ),
      )
      .for('update');
  }

  async retire(
    id: string,
    retirement: InvitationRetirement,
    executor: DbExecutor = this.db,
  ): Promise<void> {
    await executor
      .update(invitations)
      .set({
        status: retirement.status,
        revokedAt: retirement.at,
        revokedBy: retirement.by,
        updatedBy: retirement.by,
      })
      .where(eq(invitations.id, id));
  }

  /** Новый номер у действующих приглашений пользователя: ссылка та же, сверяется новый номер. */
  async updateActivePhone(
    userId: string,
    phone: string,
    actorId: string,
    executor: DbExecutor = this.db,
  ): Promise<void> {
    await executor
      .update(invitations)
      .set({ phone, updatedBy: actorId })
      .where(
        and(
          eq(invitations.userId, userId),
          eq(invitations.status, InvitationStatus.Active),
        ),
      );
  }

  async markUsed(
    id: string,
    usedAt: Date,
    telegramId: number,
    executor: DbExecutor = this.db,
  ): Promise<void> {
    await executor
      .update(invitations)
      .set({
        status: InvitationStatus.Used,
        usedAt,
        usedByTelegramId: telegramId,
      })
      .where(eq(invitations.id, id));
  }

  /** Приглашение по хешу токена вместе с оператором; `forUpdate` — блокировка строки приглашения. */
  async findByTokenHash(
    tokenHash: string,
    executor: DbExecutor = this.db,
    forUpdate = false,
  ) {
    const query = executor
      .select({
        invitation: invitations,
        user: {
          id: users.id,
          fullName: users.fullName,
          status: users.status,
          telegramId: users.telegramId,
          locale: users.locale,
          archivedAt: users.archivedAt,
        },
      })
      .from(invitations)
      .innerJoin(users, eq(users.id, invitations.userId))
      .where(eq(invitations.tokenHash, tokenHash));
    const [row] = await (forUpdate
      ? query.for('update', { of: invitations })
      : query);
    return row;
  }

  /** Последнее приглашение каждого пользователя (для карточки и списка операторов). */
  async latestByUser(
    userIds: readonly string[],
  ): Promise<Map<string, InvitationRow>> {
    const latest = new Map<string, InvitationRow>();
    if (userIds.length === 0) {
      return latest;
    }
    const rows = await this.db
      .selectDistinctOn([invitations.userId])
      .from(invitations)
      .where(inArray(invitations.userId, [...userIds]))
      .orderBy(
        invitations.userId,
        desc(invitations.createdAt),
        desc(invitations.id),
      );
    for (const row of rows) {
      latest.set(row.userId, row);
    }
    return latest;
  }
}
