import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, isNull } from 'drizzle-orm';
import type { Locale } from '../../common/constants/locale.constants';
import { UserRole, UserStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import { regions, userRegions, users } from '../../database/schema';

const operatorConditions = () => [
  eq(users.role, UserRole.Operator),
  isNull(users.archivedAt),
];

/** Операторы глазами Mini App: поиск по Telegram, профиль с регионом, язык, контакт менеджера. */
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

  /** Профиль для `AppOperator`: имя, язык, регион (у оператора он один). */
  async findProfile(userId: string) {
    const [row] = await this.db
      .select({
        id: users.id,
        fullName: users.fullName,
        locale: users.locale,
        region: {
          id: regions.id,
          nameRu: regions.nameRu,
          nameUz: regions.nameUz,
          nameEn: regions.nameEn,
        },
      })
      .from(users)
      .leftJoin(userRegions, eq(userRegions.userId, users.id))
      .leftJoin(regions, eq(regions.id, userRegions.regionId))
      .where(and(eq(users.id, userId), ...operatorConditions()))
      .orderBy(asc(regions.sortOrder))
      .limit(1);
    return row;
  }

  async findRegionId(userId: string): Promise<string | undefined> {
    const [row] = await this.db
      .select({ regionId: userRegions.regionId })
      .from(userRegions)
      .where(eq(userRegions.userId, userId))
      .limit(1);
    return row?.regionId;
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

  /** Самый давний активный менеджер региона — контакт для экрана «Доступ отключён». */
  async findRegionManager(regionId: string) {
    const [row] = await this.db
      .select({ fullName: users.fullName, phone: users.phone })
      .from(users)
      .innerJoin(userRegions, eq(userRegions.userId, users.id))
      .where(
        and(
          eq(userRegions.regionId, regionId),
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
