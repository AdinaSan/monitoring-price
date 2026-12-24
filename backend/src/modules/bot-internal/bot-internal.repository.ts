import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, gt, isNull, lte, ne } from 'drizzle-orm';
import type { Locale } from '../../common/constants/locale.constants';
import { UserRole, UserStatus, WaveStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { users, waves } from '../../database/schema';

/** Запросы бота к пользователям и волнам. Поиск по telegram_id идёт по уникальному частичному индексу. */
@Injectable()
export class BotInternalRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** Неархивный оператор по Telegram id — один индексный запрос (бот спрашивает на каждый `/start`). */
  async findOperatorByTelegramId(telegramId: number) {
    const [row] = await this.db
      .select({
        status: users.status,
        fullName: users.fullName,
        locale: users.locale,
      })
      .from(users)
      .where(
        and(
          eq(users.telegramId, telegramId),
          isNull(users.archivedAt),
          eq(users.role, UserRole.Operator),
        ),
      );
    return row;
  }

  /** Другой неархивный пользователь, к которому привязан этот Telegram-аккаунт. */
  async findTelegramHolder(
    telegramId: number,
    exceptUserId: string,
    executor: DbExecutor,
  ) {
    const [row] = await executor
      .select({ id: users.id, status: users.status })
      .from(users)
      .where(
        and(
          eq(users.telegramId, telegramId),
          isNull(users.archivedAt),
          ne(users.id, exceptUserId),
        ),
      );
    return row;
  }

  /** Снять Telegram с записи оператора из архива: аккаунт переходит к новой записи. */
  async releaseTelegram(userId: string, executor: DbExecutor): Promise<void> {
    await executor
      .update(users)
      .set({ telegramId: null, updatedBy: null })
      .where(eq(users.id, userId));
  }

  async activate(
    userId: string,
    telegramId: number,
    locale: Locale,
    executor: DbExecutor,
  ): Promise<void> {
    await executor
      .update(users)
      .set({ status: UserStatus.Active, telegramId, locale, updatedBy: null })
      .where(eq(users.id, userId));
  }

  /** Язык неархивного оператора по Telegram id; `false` — такого нет. */
  async updateLanguage(telegramId: number, locale: Locale): Promise<boolean> {
    const rows = await this.db
      .update(users)
      .set({ locale })
      .where(
        and(
          eq(users.telegramId, telegramId),
          isNull(users.archivedAt),
          eq(users.role, UserRole.Operator),
        ),
      )
      .returning({ id: users.id });
    return rows.length > 0;
  }

  /** Номер текущей волны (идёт сейчас, последняя по старту) или `null`. */
  async currentWaveNumber(now: Date): Promise<number | null> {
    const [row] = await this.db
      .select({ number: waves.number })
      .from(waves)
      .where(
        and(
          eq(waves.status, WaveStatus.Active),
          lte(waves.startsAt, now),
          gt(waves.endsAt, now),
        ),
      )
      .orderBy(desc(waves.startsAt))
      .limit(1);
    return row?.number ?? null;
  }

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }
}
