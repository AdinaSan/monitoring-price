import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import type { Locale } from '../../common/constants/locale.constants';
import { UserRole, UserStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import { regions, userRegions, users } from '../../database/schema';

const operatorConditions = () => [
  eq(users.role, UserRole.Operator),
  isNull(users.archivedAt),
];

/** Операторы глазами Mini App: поиск по Telegram, профиль с регионами, язык, контакт менеджера. */
@Injectable()
export class AppOperatorsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** Неархивный оператор по Telegram id (уникальный частичный индекс). */
  async findByTelegramId(telegramId: number) {
    const [row] = await this.db
      .select({ id: users.id, status: users.status })
      .from(users)
      .where(and(eq(users.telegramId, telegramId), ...operatorConditions()));
    return row;
  }

  /** Профиль для `AppOperator`: имя и язык. */
  async findProfile(userId: string) {
    const [row] = await this.db
      .select({
        id: users.id,
        fullName: users.fullName,
        locale: users.locale,
      })
      .from(users)
      .where(and(eq(users.id, userId), ...operatorConditions()));
    return row;
  }

  /** Действующие регионы оператора в порядке справочника. */
  async findRegions(userId: string) {
    return this.db
      .select({
        id: regions.id,
        nameRu: regions.nameRu,
        nameUz: regions.nameUz,
        nameEn: regions.nameEn,
      })
      .from(userRegions)
      .innerJoin(regions, eq(regions.id, userRegions.regionId))
      .where(and(eq(userRegions.userId, userId), isNull(regions.archivedAt)))
      .orderBy(asc(regions.sortOrder), asc(regions.id));
  }

  async updateLocale(userId: string, locale: Locale): Promise<void> {
    await this.db
      .update(users)
      .set({ locale, updatedBy: userId })
      .where(and(eq(users.id, userId), ...operatorConditions()));
  }

  async markLoggedIn(userId: string, at: Date): Promise<void> {
    await this.db
      .update(users)
      .set({ lastLoginAt: at })
      .where(eq(users.id, userId));
  }

  /** Самый давний активный менеджер регионов оператора — контакт для экрана «Доступ отключён». */
  async findManagerOf(operatorId: string) {
    const operatorRegions = this.db
      .select({ regionId: userRegions.regionId })
      .from(userRegions)
      .where(eq(userRegions.userId, operatorId));
    const [row] = await this.db
      .select({ fullName: users.fullName, phone: users.phone })
      .from(users)
      .innerJoin(userRegions, eq(userRegions.userId, users.id))
      .where(
        and(
          inArray(userRegions.regionId, operatorRegions),
          eq(users.role, UserRole.Manager),
          eq(users.status, UserStatus.Active),
          isNull(users.archivedAt),
        ),
      )
      .orderBy(asc(users.createdAt), asc(users.id))
      .limit(1);
    return row;
  }
}
