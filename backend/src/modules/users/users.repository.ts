import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  count,
  eq,
  exists,
  ilike,
  inArray,
  isNull,
  ne,
  or,
  type SQL,
} from 'drizzle-orm';
import { UserRole, UserStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { userRegions, users } from '../../database/schema';
import { OFFICE_ROLES } from '../access/permission.enum';

export type UserRow = typeof users.$inferSelect;
export type NewUserRow = typeof users.$inferInsert;
export type UserPatch = Partial<
  Pick<
    UserRow,
    | 'fullName'
    | 'email'
    | 'role'
    | 'status'
    | 'locale'
    | 'allRegions'
    | 'passwordHash'
    | 'passwordChangedAt'
    | 'failedLoginCount'
    | 'loginLockedUntil'
    | 'updatedBy'
  >
>;

export interface UserListFilter {
  role?: UserRole;
  status?: UserStatus;
  regionId?: string;
  search?: string;
  limit: number;
  offset: number;
}

const LIKE_SPECIAL_CHARS = /[\\%_]/g;

/** Сотрудники офиса (роль manager/approver/super, не в архиве). Операторов не касается. */
@Injectable()
export class UsersRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async list(
    filter: UserListFilter,
  ): Promise<{ rows: UserRow[]; total: number }> {
    const where = and(
      ...this.officeConditions(),
      ...this.filterConditions(filter),
    );
    const [rows, [total]] = await Promise.all([
      this.db
        .select()
        .from(users)
        .where(where)
        .orderBy(asc(users.fullName), asc(users.id))
        .limit(filter.limit)
        .offset(filter.offset),
      this.db.select({ value: count() }).from(users).where(where),
    ]);
    return { rows, total: total?.value ?? 0 };
  }

  /** Сотрудники по ролям с теми же фильтрами, кроме роли. */
  async countByRole(
    filter: Omit<UserListFilter, 'role' | 'limit' | 'offset'>,
  ): Promise<Map<UserRole, number>> {
    const rows = await this.db
      .select({ role: users.role, value: count() })
      .from(users)
      .where(
        and(
          ...this.officeConditions(),
          ...this.filterConditions({ ...filter, role: undefined }),
        ),
      )
      .groupBy(users.role);
    return new Map(rows.map((row) => [row.role, row.value]));
  }

  async findOfficeUser(
    id: string,
    executor: DbExecutor = this.db,
  ): Promise<UserRow | undefined> {
    const [row] = await executor
      .select()
      .from(users)
      .where(and(eq(users.id, id), ...this.officeConditions()));
    return row;
  }

  /** Регионы пользователей: userId → regionId[]. */
  async regionIdsByUser(
    userIds: readonly string[],
  ): Promise<Map<string, string[]>> {
    const result = new Map<string, string[]>();
    if (userIds.length === 0) {
      return result;
    }
    const rows = await this.db
      .select({ userId: userRegions.userId, regionId: userRegions.regionId })
      .from(userRegions)
      .where(inArray(userRegions.userId, [...userIds]));
    for (const row of rows) {
      result.set(row.userId, [...(result.get(row.userId) ?? []), row.regionId]);
    }
    return result;
  }

  /** Какое из полей уже занято другим неархивным пользователем. */
  async findTakenField(
    values: { login?: string; email?: string },
    exceptUserId?: string,
  ): Promise<'login' | 'email' | null> {
    const [row] = await this.db
      .select({ login: users.login, email: users.email })
      .from(users)
      .where(
        and(
          isNull(users.archivedAt),
          exceptUserId === undefined ? undefined : ne(users.id, exceptUserId),
          or(
            values.login === undefined
              ? undefined
              : eq(users.login, values.login),
            values.email === undefined
              ? undefined
              : eq(users.email, values.email),
          ),
        ),
      )
      .limit(1);
    if (!row) {
      return null;
    }
    return values.login !== undefined && row.login === values.login
      ? 'login'
      : 'email';
  }

  async insert(user: NewUserRow, executor: DbExecutor): Promise<UserRow> {
    const [row] = await executor.insert(users).values(user).returning();
    if (!row) {
      throw new Error('User insert returned no row');
    }
    return row;
  }

  async update(
    id: string,
    patch: UserPatch,
    executor: DbExecutor,
  ): Promise<void> {
    await executor.update(users).set(patch).where(eq(users.id, id));
  }

  async replaceRegions(
    userId: string,
    regionIds: readonly string[],
    createdBy: string,
    executor: DbExecutor,
  ): Promise<void> {
    await executor.delete(userRegions).where(eq(userRegions.userId, userId));
    if (regionIds.length > 0) {
      await executor
        .insert(userRegions)
        .values(regionIds.map((regionId) => ({ userId, regionId, createdBy })));
    }
  }

  /** Активные суперадмины, кроме указанного; строки блокируются до конца транзакции. */
  async lockOtherActiveSuperadmins(
    exceptUserId: string,
    executor: DbExecutor,
  ): Promise<number> {
    const rows = await executor
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.role, UserRole.Super),
          eq(users.status, UserStatus.Active),
          isNull(users.archivedAt),
          ne(users.id, exceptUserId),
        ),
      )
      .for('update');
    return rows.length;
  }

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  private officeConditions(): SQL[] {
    return [inArray(users.role, [...OFFICE_ROLES]), isNull(users.archivedAt)];
  }

  private filterConditions(
    filter: Omit<UserListFilter, 'limit' | 'offset'>,
  ): (SQL | undefined)[] {
    const pattern =
      filter.search === undefined
        ? undefined
        : `%${filter.search.replace(LIKE_SPECIAL_CHARS, (char) => `\\${char}`)}%`;
    return [
      filter.role === undefined ? undefined : eq(users.role, filter.role),
      filter.status === undefined ? undefined : eq(users.status, filter.status),
      filter.regionId === undefined
        ? undefined
        : or(
            eq(users.role, UserRole.Super),
            exists(
              this.db
                .select({ userId: userRegions.userId })
                .from(userRegions)
                .where(
                  and(
                    eq(userRegions.userId, users.id),
                    eq(userRegions.regionId, filter.regionId),
                  ),
                ),
            ),
          ),
      pattern === undefined
        ? undefined
        : or(
            ilike(users.fullName, pattern),
            ilike(users.login, pattern),
            ilike(users.email, pattern),
          ),
    ];
  }
}
