import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, gt, isNull, ne, type SQL } from 'drizzle-orm';
import { SessionKind } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { sessions, users } from '../../database/schema';

export type SessionRow = typeof sessions.$inferSelect;

export interface NewSession {
  userId: string;
  tokenHash: string;
  rememberMe: boolean;
  expiresAt: Date;
  lastSeenAt: Date;
  ip: string | null;
  userAgent: string | null;
}

export interface RevokeCommand {
  userId: string;
  revokedAt: Date;
  revokedBy: string | null;
  /** Только этот сеанс. */
  sessionId?: string;
  /** Все, кроме этого сеанса. */
  exceptSessionId?: string;
}

/** Сессии админки (kind = admin). Сессии Mini App ведёт свой модуль (BE-1.10). */
@Injectable()
export class SessionsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async insert(session: NewSession): Promise<SessionRow> {
    const [row] = await this.db
      .insert(sessions)
      .values({ ...session, kind: SessionKind.Admin })
      .returning();
    if (!row) {
      throw new Error('Session insert returned no row');
    }
    return row;
  }

  /** Незавершённая сессия по хешу токена вместе с пользователем. */
  async findLiveByTokenHash(tokenHash: string) {
    const [row] = await this.db
      .select({
        session: sessions,
        user: {
          role: users.role,
          status: users.status,
          archivedAt: users.archivedAt,
        },
      })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(
        and(
          eq(sessions.tokenHash, tokenHash),
          eq(sessions.kind, SessionKind.Admin),
          isNull(sessions.revokedAt),
        ),
      );
    return row;
  }

  async touch(id: string, lastSeenAt: Date, expiresAt: Date): Promise<void> {
    await this.db
      .update(sessions)
      .set({ lastSeenAt, expiresAt })
      .where(eq(sessions.id, id));
  }

  /** Действующие сессии пользователя, последние активные — первыми. */
  listLive(userId: string, now: Date): Promise<SessionRow[]> {
    return this.db
      .select()
      .from(sessions)
      .where(and(...this.liveConditions(userId), gt(sessions.expiresAt, now)))
      .orderBy(desc(sessions.lastSeenAt));
  }

  /** Завершить сессии по условию; возвращает id завершённых. */
  async revoke(
    command: RevokeCommand,
    executor: DbExecutor = this.db,
  ): Promise<string[]> {
    const rows = await executor
      .update(sessions)
      .set({ revokedAt: command.revokedAt, revokedBy: command.revokedBy })
      .where(
        and(
          ...this.liveConditions(command.userId),
          command.sessionId === undefined
            ? undefined
            : eq(sessions.id, command.sessionId),
          command.exceptSessionId === undefined
            ? undefined
            : ne(sessions.id, command.exceptSessionId),
        ),
      )
      .returning({ id: sessions.id });
    return rows.map((row) => row.id);
  }

  async revokeByTokenHash(tokenHash: string, revokedAt: Date): Promise<void> {
    await this.db
      .update(sessions)
      .set({ revokedAt })
      .where(
        and(eq(sessions.tokenHash, tokenHash), isNull(sessions.revokedAt)),
      );
  }

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  private liveConditions(userId: string): SQL[] {
    return [
      eq(sessions.userId, userId),
      eq(sessions.kind, SessionKind.Admin),
      isNull(sessions.revokedAt),
    ];
  }
}
