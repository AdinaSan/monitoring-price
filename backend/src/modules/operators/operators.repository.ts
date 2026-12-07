import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  count,
  eq,
  exists,
  gt,
  ilike,
  inArray,
  isNull,
  ne,
  not,
  or,
  type SQL,
} from 'drizzle-orm';
import { InvitationStatus, UserRole, UserStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import { invitations, userRegions, users } from '../../database/schema';
import type { RegionScope } from '../access/region-scope';
import { OperatorAccess } from './operator-access.enum';

export type OperatorUserRow = typeof users.$inferSelect;
export type OperatorPatch = Partial<
  Pick<OperatorUserRow, 'status' | 'telegramId' | 'locale' | 'updatedBy'>
>;

export interface OperatorRecord {
  user: OperatorUserRow;
  regionId: string;
}

export interface OperatorListFilter {
  statuses?: readonly UserStatus[];
  access?: OperatorAccess;
  regionId?: string;
  search?: string;
  scope: RegionScope;
  now: Date;
  limit: number;
  offset: number;
}

const LIKE_SPECIAL_CHARS = /[\\%_]/g;
const NON_DIGITS = /\D/g;
const escapeLike = (value: string) =>
  value.replace(LIKE_SPECIAL_CHARS, (char) => `\\${char}`);

/** Операторы (role = operator, не в архиве) с их регионом (у оператора он один). */
@Injectable()
export class OperatorsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async list(
    filter: OperatorListFilter,
  ): Promise<{ rows: OperatorRecord[]; total: number }> {
    const where = and(
      ...this.baseConditions(filter.scope),
      ...this.filters(filter),
    );
    const [rows, [total]] = await Promise.all([
      this.db
        .select({ user: users, regionId: userRegions.regionId })
        .from(users)
        .innerJoin(userRegions, eq(userRegions.userId, users.id))
        .where(where)
        .orderBy(asc(users.fullName), asc(users.id))
        .limit(filter.limit)
        .offset(filter.offset),
      this.db
        .select({ value: count() })
        .from(users)
        .innerJoin(userRegions, eq(userRegions.userId, users.id))
        .where(where),
    ]);
    return { rows, total: total?.value ?? 0 };
  }

  /** Оператор по id; `forUpdate` — блокировка строки пользователя до конца транзакции. */
  async find(
    id: string,
    executor: DbExecutor = this.db,
    forUpdate = false,
  ): Promise<OperatorRecord | undefined> {
    const query = executor
      .select({ user: users, regionId: userRegions.regionId })
      .from(users)
      .innerJoin(userRegions, eq(userRegions.userId, users.id))
      .where(and(eq(users.id, id), ...this.operatorConditions()));
    const [row] = await (forUpdate
      ? query.for('update', { of: users })
      : query);
    return row;
  }

  /** Занят ли номер другим неархивным пользователем (любой роли). */
  async isPhoneTaken(phone: string, exceptUserId?: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.phone, phone),
          isNull(users.archivedAt),
          exceptUserId === undefined ? undefined : ne(users.id, exceptUserId),
        ),
      )
      .limit(1);
    return row !== undefined;
  }

  async insert(
    operator: { fullName: string; phone: string; actorId: string },
    regionId: string,
    executor: DbExecutor,
  ): Promise<OperatorUserRow> {
    const [row] = await executor
      .insert(users)
      .values({
        role: UserRole.Operator,
        status: UserStatus.Invited,
        fullName: operator.fullName,
        phone: operator.phone,
        updatedBy: operator.actorId,
      })
      .returning();
    if (!row) {
      throw new Error('Operator insert returned no row');
    }
    await executor
      .insert(userRegions)
      .values({ userId: row.id, regionId, createdBy: operator.actorId });
    return row;
  }

  async update(
    id: string,
    patch: OperatorPatch,
    executor: DbExecutor,
  ): Promise<void> {
    await executor.update(users).set(patch).where(eq(users.id, id));
  }

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  private operatorConditions(): SQL[] {
    return [eq(users.role, UserRole.Operator), isNull(users.archivedAt)];
  }

  private baseConditions(scope: RegionScope): (SQL | undefined)[] {
    return [
      ...this.operatorConditions(),
      scope.whereRegion(userRegions.regionId),
    ];
  }

  private filters(filter: OperatorListFilter): (SQL | undefined)[] {
    return [
      filter.statuses === undefined
        ? undefined
        : inArray(users.status, [...filter.statuses]),
      filter.regionId === undefined
        ? undefined
        : eq(userRegions.regionId, filter.regionId),
      filter.access === undefined
        ? undefined
        : this.accessCondition(filter.access, filter.now),
      filter.search === undefined
        ? undefined
        : this.searchCondition(filter.search),
    ];
  }

  private accessCondition(access: OperatorAccess, now: Date): SQL | undefined {
    const liveInvitation = exists(
      this.db
        .select({ id: invitations.id })
        .from(invitations)
        .where(
          and(
            eq(invitations.userId, users.id),
            eq(invitations.status, InvitationStatus.Active),
            gt(invitations.expiresAt, now),
          ),
        ),
    );
    switch (access) {
      case OperatorAccess.Linked:
        return eq(users.status, UserStatus.Active);
      case OperatorAccess.Unlinked:
        return eq(users.status, UserStatus.Disabled);
      case OperatorAccess.AwaitingActivation:
        return and(eq(users.status, UserStatus.Invited), liveInvitation);
      case OperatorAccess.NoInvitation:
        return and(eq(users.status, UserStatus.Invited), not(liveInvitation));
    }
  }

  private searchCondition(search: string): SQL | undefined {
    const digits = search.replace(NON_DIGITS, '');
    return or(
      ilike(users.fullName, `%${escapeLike(search)}%`),
      digits.length === 0 ? undefined : ilike(users.phone, `%${digits}%`),
    );
  }
}
