import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { SessionKind } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { sessions, users } from '../../database/schema';

export interface NewAppSession {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  lastSeenAt: Date;
  ip: string | null;
  userAgent: string | null;
}

/** Сессии Mini App (kind = mini_app): только хеш токена. Сессии админки — модуль sessions. */
@Injectable()
export class AppSessionsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async insert(session: NewAppSession): Promise<{ id: string }> {
    const [row] = await this.db
      .insert(sessions)
      .values({ ...session, kind: SessionKind.MiniApp })
      .returning({ id: sessions.id });
    if (!row) {
      throw new Error('Mini App session insert returned no row');
    }
    return row;
  }

  /**
   * Сессия по хешу токена — в том числе завершённая: если оператора отключили, клиент должен
   * получить 403 `OPERATOR_REVOKED`, а не безликий 401. Один запрос по уникальному индексу.
   */
  async findByTokenHash(tokenHash: string) {
    const [row] = await this.db
      .select({
        session: {
          id: sessions.id,
          expiresAt: sessions.expiresAt,
          revokedAt: sessions.revokedAt,
        },
        user: {
          id: users.id,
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
          eq(sessions.kind, SessionKind.MiniApp),
        ),
      );
    return row;
  }

  /** Завершить все действующие сессии Mini App пользователя; возвращает их количество. */
  async revokeAllForUser(
    userId: string,
    revokedAt: Date,
    revokedBy: string | null,
    executor: DbExecutor = this.db,
  ): Promise<number> {
    const rows = await executor
      .update(sessions)
      .set({ revokedAt, revokedBy })
      .where(
        and(
          eq(sessions.userId, userId),
          eq(sessions.kind, SessionKind.MiniApp),
          isNull(sessions.revokedAt),
        ),
      )
      .returning({ id: sessions.id });
    return rows.length;
  }
}
