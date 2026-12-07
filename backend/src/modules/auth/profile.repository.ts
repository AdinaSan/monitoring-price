import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import type { Locale } from '../../common/constants/locale.constants';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { users } from '../../database/schema';

/** Изменения, которые сотрудник вносит в свой профиль сам (BE-2.15). */
@Injectable()
export class ProfileRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async updateLocale(
    userId: string,
    locale: Locale,
    executor: DbExecutor,
  ): Promise<void> {
    await executor
      .update(users)
      .set({ locale, updatedBy: userId })
      .where(eq(users.id, userId));
  }

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }
}
