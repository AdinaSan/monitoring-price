import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  eq,
  exists,
  inArray,
  isNotNull,
  isNull,
  notExists,
  or,
  sql,
} from 'drizzle-orm';
import type { Locale } from '../../common/constants/locale.constants';
import {
  NotificationChannel,
  type UserRole,
  UserStatus,
} from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import {
  userNotificationSubscriptions,
  userRegions,
  users,
} from '../../database/schema';
import { OFFICE_ROLES, RegionScopeKind } from '../access/permission.enum';
import { permissionsOf, regionScopeKindOf } from '../access/permission-matrix';
import {
  OFFICE_EMAIL_PERMISSION,
  type OfficeEmailEvent,
} from './office-mail.constants';

export interface OfficeRecipient {
  id: string;
  role: UserRole;
  email: string;
  locale: Locale;
}

/** Кому: регион события (сотрудники с этим регионом и роли «все регионы») или конкретные люди. */
export type RecipientScope =
  { regionIds: readonly string[] } | { userIds: readonly string[] };

/**
 * Получатели письма офису: активные сотрудники с почтой, с правом на событие по матрице ролей,
 * в нужном регионе и не отписанные от письма в «Моём профиле».
 */
@Injectable()
export class OfficeRecipientsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async find(
    event: OfficeEmailEvent,
    scope: RecipientScope,
    executor: DbExecutor = this.db,
  ): Promise<OfficeRecipient[]> {
    const permission = OFFICE_EMAIL_PERMISSION[event];
    const roles = OFFICE_ROLES.filter((role) =>
      permissionsOf(role).has(permission),
    );
    if (roles.length === 0) return [];
    const allRegionRoles = roles.filter(
      (role) => regionScopeKindOf(role) === RegionScopeKind.All,
    );
    const target =
      'userIds' in scope
        ? scope.userIds.length > 0
          ? inArray(users.id, [...scope.userIds])
          : sql`false`
        : or(
            allRegionRoles.length > 0
              ? inArray(users.role, allRegionRoles)
              : sql`false`,
            scope.regionIds.length > 0
              ? exists(
                  executor
                    .select({ one: sql`1` })
                    .from(userRegions)
                    .where(
                      and(
                        eq(userRegions.userId, users.id),
                        inArray(userRegions.regionId, [...scope.regionIds]),
                      ),
                    ),
                )
              : sql`false`,
          );
    const rows = await executor
      .select({
        id: users.id,
        role: users.role,
        email: users.email,
        locale: users.locale,
      })
      .from(users)
      .where(
        and(
          inArray(users.role, roles),
          eq(users.status, UserStatus.Active),
          isNull(users.archivedAt),
          isNotNull(users.email),
          target,
          notExists(
            executor
              .select({ one: sql`1` })
              .from(userNotificationSubscriptions)
              .where(
                and(
                  eq(userNotificationSubscriptions.userId, users.id),
                  eq(userNotificationSubscriptions.event, event),
                  eq(
                    userNotificationSubscriptions.channel,
                    NotificationChannel.Email,
                  ),
                  eq(userNotificationSubscriptions.isEnabled, false),
                ),
              ),
          ),
        ),
      );
    return rows.flatMap((row) =>
      row.email === null
        ? []
        : [
            {
              id: row.id,
              role: row.role,
              email: row.email,
              locale: row.locale,
            },
          ],
    );
  }

  /** Регионы сотрудника или оператора (для писем о нём). */
  async regionIdsOf(
    userId: string,
    executor: DbExecutor = this.db,
  ): Promise<string[]> {
    const rows = await executor
      .select({ regionId: userRegions.regionId })
      .from(userRegions)
      .where(eq(userRegions.userId, userId));
    return rows.map((row) => row.regionId);
  }
}
