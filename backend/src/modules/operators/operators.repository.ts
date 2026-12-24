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
  Pick<
    OperatorUserRow,
    | 'status'
    | 'telegramId'
    | 'locale'
    | 'fullName'
    | 'phone'
    | 'allRegions'
    | 'updatedBy'
  >
>;

export interface OperatorRecord {
  user: OperatorUserRow;
  /** Регионы, где работает оператор (один или несколько). */
  regionIds: string[];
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

/** Операторы (role = operator, не в архиве) с их регионами. */
@Injectable()
export class OperatorsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async list(
    filter: OperatorListFilter,
  ): Promise<{ rows: OperatorRecord[]; total: number }> {
    const where = and(
      ...this.operatorConditions(),
      this.worksIn(filter.scope.whereRegion(userRegions.regionId)),
      ...this.filters(filter),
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
    return {
      rows: await this.withRegions(rows, this.db),
      total: total?.value ?? 0,
    };
  }

  /** Оператор по id; `forUpdate` — блокировка строки пользователя до конца транзакции. */
  async find(
    id: string,
    executor: DbExecutor = this.db,
    forUpdate = false,
  ): Promise<OperatorRecord | undefined> {
    const query = executor
      .select()
      .from(users)
      .where(and(eq(users.id, id), ...this.operatorConditions()));
    const rows = await (forUpdate ? query.for('update') : query);
    const [record] = await this.withRegions(rows, executor);
    return record;
  }

  /** Неархивный пользователь любой роли с этим номером и его регионы. */
  async findByPhone(
    phone: string,
    exceptUserId?: string,
  ): Promise<OperatorRecord | undefined> {
    const rows = await this.db
      .select()
      .from(users)
      .where(
        and(
          eq(users.phone, phone),
          isNull(users.archivedAt),
          exceptUserId === undefined ? undefined : ne(users.id, exceptUserId),
        ),
      )
      .limit(1);
    const [record] = await this.withRegions(rows, this.db);
    return record;
  }

  async insert(
    operator: {
      fullName: string;
      phone: string;
      allRegions: boolean;
      actorId: string;
    },
    regionIds: readonly string[],
    executor: DbExecutor,
  ): Promise<OperatorUserRow> {
    const [row] = await executor
      .insert(users)
      .values({
        role: UserRole.Operator,
        status: UserStatus.Invited,
        fullName: operator.fullName,
        phone: operator.phone,
        allRegions: operator.allRegions,
        updatedBy: operator.actorId,
      })
      .returning();
    if (!row) {
      throw new Error('Operator insert returned no row');
    }
    await this.addRegions(row.id, regionIds, operator.actorId, executor);
    return row;
  }

  async update(
    id: string,
    patch: OperatorPatch,
    executor: DbExecutor,
  ): Promise<void> {
    await executor.update(users).set(patch).where(eq(users.id, id));
  }

  async addRegions(
    userId: string,
    regionIds: readonly string[],
    createdBy: string,
    executor: DbExecutor,
  ): Promise<void> {
    if (regionIds.length === 0) return;
    await executor
      .insert(userRegions)
      .values(regionIds.map((regionId) => ({ userId, regionId, createdBy })));
  }

  async removeRegions(
    userId: string,
    regionIds: readonly string[],
    executor: DbExecutor,
  ): Promise<void> {
    if (regionIds.length === 0) return;
    await executor
      .delete(userRegions)
      .where(
        and(
          eq(userRegions.userId, userId),
          inArray(userRegions.regionId, [...regionIds]),
        ),
      );
  }

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  private operatorConditions(): SQL[] {
    return [eq(users.role, UserRole.Operator), isNull(users.archivedAt)];
  }

  /** Хотя бы один регион оператора подходит под условие; `undefined` — без ограничения. */
  private worksIn(condition: SQL | undefined): SQL | undefined {
    return condition === undefined
      ? undefined
      : exists(
          this.db
            .select({ regionId: userRegions.regionId })
            .from(userRegions)
            .where(and(eq(userRegions.userId, users.id), condition)),
        );
  }

  private async withRegions(
    rows: readonly OperatorUserRow[],
    executor: DbExecutor,
  ): Promise<OperatorRecord[]> {
    if (rows.length === 0) return [];
    const links = await executor
      .select({ userId: userRegions.userId, regionId: userRegions.regionId })
      .from(userRegions)
      .where(
        inArray(
          userRegions.userId,
          rows.map((row) => row.id),
        ),
      );
    return rows.map((user) => ({
      user,
      regionIds: links
        .filter((link) => link.userId === user.id)
        .map((link) => link.regionId),
    }));
  }

  private filters(filter: OperatorListFilter): (SQL | undefined)[] {
    return [
      filter.statuses === undefined
        ? undefined
        : inArray(users.status, [...filter.statuses]),
      filter.regionId === undefined
        ? undefined
        : this.worksIn(eq(userRegions.regionId, filter.regionId)),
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
