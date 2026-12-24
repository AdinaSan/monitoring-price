import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  count,
  eq,
  ilike,
  inArray,
  isNotNull,
  isNull,
  or,
  type SQL,
  sql,
} from 'drizzle-orm';
import { BasketVersionStatus, UserStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database, DbExecutor } from '../../database/database.types';
import {
  basketCompetitors,
  basketItems,
  basketOperators,
  basketSchedules,
  basketStores,
  basketVersions,
  baskets,
  users,
} from '../../database/schema';
import { OFFICE_ROLES } from '../access/permission.enum';
import { BasketArchiveFilter } from './baskets.constants';
import {
  basketCoverage,
  EMPTY_COVERAGE,
  type BasketCoverage,
} from './basket-coverage';
import { containsPattern } from './search-pattern';

/** Действующий сотрудник офиса: роль офисная, учётная запись активна и не в архиве. */
const ACTIVE_OFFICE_USER = and(
  inArray(users.role, [...OFFICE_ROLES]),
  eq(users.status, UserStatus.Active),
  isNull(users.archivedAt),
);

export type BasketRow = typeof baskets.$inferSelect;
export type ScheduleRow = typeof basketSchedules.$inferSelect;
export type BasketInsert = Pick<
  typeof baskets.$inferInsert,
  'code' | 'name' | 'description' | 'ownerId' | 'kind' | 'updatedBy'
>;
export type BasketPatch = Partial<
  Pick<
    BasketRow,
    'name' | 'description' | 'ownerId' | 'kind' | 'archivedAt' | 'updatedBy'
  >
>;

export interface BasketRecord {
  basket: BasketRow;
  ownerName: string | null;
  schedule: ScheduleRow | null;
  version: typeof basketVersions.$inferSelect | null;
  itemsCount: number;
  competitorsCount: number;
  storesCount: number;
  coverage: BasketCoverage;
  operators: { id: string; fullName: string }[];
}

type BasketQueryRow = Omit<BasketRecord, 'operators' | 'coverage'>;

export interface BasketListFilter {
  archive: BasketArchiveFilter;
  search?: string;
  limit: number;
  offset: number;
}

/** Корзины с расписанием, активной версией и счётчиками (BE-2.06). */
@Injectable()
export class BasketsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  async list(
    filter: BasketListFilter,
  ): Promise<{ rows: BasketRecord[]; total: number }> {
    const where = and(
      this.archiveCondition(filter.archive),
      this.search(filter.search),
    );
    const [rows, [total]] = await Promise.all([
      this.query(this.db)
        .where(where)
        .orderBy(asc(baskets.code))
        .limit(filter.limit)
        .offset(filter.offset),
      this.db.select({ value: count() }).from(baskets).where(where),
    ]);
    return {
      rows: await this.withDetails(this.db, rows),
      total: total?.value ?? 0,
    };
  }

  async find(
    id: string,
    executor: DbExecutor = this.db,
  ): Promise<BasketRecord | undefined> {
    const [row] = await this.query(executor).where(eq(baskets.id, id));
    if (row === undefined) {
      return undefined;
    }
    const [record] = await this.withDetails(executor, [row]);
    return record;
  }

  /** Строка корзины с блокировкой до конца транзакции (изменения не теряются при гонке). */
  async lock(tx: DbExecutor, id: string): Promise<BasketRow | undefined> {
    const [row] = await tx
      .select()
      .from(baskets)
      .where(eq(baskets.id, id))
      .for('update');
    return row;
  }

  async insert(tx: DbExecutor, values: BasketInsert): Promise<BasketRow> {
    const [row] = await tx.insert(baskets).values(values).returning();
    if (row === undefined) {
      throw new Error('Basket insert returned no row');
    }
    return row;
  }

  /** Коды корзин (и архивных), начинающиеся с основы, — чтобы подобрать свободный. */
  async codesStartingWith(tx: DbExecutor, base: string): Promise<string[]> {
    const rows = await tx
      .select({ code: baskets.code })
      .from(baskets)
      .where(sql`starts_with(${baskets.code}, ${base})`);
    return rows.map((row) => row.code);
  }

  async update(tx: DbExecutor, id: string, patch: BasketPatch): Promise<void> {
    await tx.update(baskets).set(patch).where(eq(baskets.id, id));
  }

  async upsertSchedule(
    tx: DbExecutor,
    values: Omit<typeof basketSchedules.$inferInsert, 'id'>,
  ): Promise<void> {
    await tx
      .insert(basketSchedules)
      .values(values)
      .onConflictDoUpdate({
        target: basketSchedules.basketId,
        set: {
          frequency: values.frequency,
          startDate: values.startDate,
          startWeekday: values.startWeekday,
          collectionDays: values.collectionDays,
          isActive: values.isActive,
          updatedBy: values.updatedBy,
        },
      });
  }

  /** Действующий сотрудник офиса — кандидат в ответственные. */
  async isActiveOfficeUser(id: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.id, id), ACTIVE_OFFICE_USER));
    return row !== undefined;
  }

  /** Все действующие сотрудники офиса по алфавиту — список выбора «Ответственный». */
  listOwnerCandidates() {
    return this.db
      .select({ id: users.id, fullName: users.fullName, role: users.role })
      .from(users)
      .where(ACTIVE_OFFICE_USER)
      .orderBy(asc(users.fullName), asc(users.id));
  }

  private query(executor: DbExecutor) {
    return executor
      .select({
        basket: baskets,
        ownerName: users.fullName,
        schedule: basketSchedules,
        version: basketVersions,
        itemsCount: executor.$count(
          basketItems,
          eq(basketItems.versionId, basketVersions.id),
        ),
        competitorsCount: executor.$count(
          basketCompetitors,
          eq(basketCompetitors.basketId, baskets.id),
        ),
        storesCount: executor.$count(
          basketStores,
          eq(basketStores.basketId, baskets.id),
        ),
      })
      .from(baskets)
      .leftJoin(users, eq(users.id, baskets.ownerId))
      .leftJoin(basketSchedules, eq(basketSchedules.basketId, baskets.id))
      .leftJoin(
        basketVersions,
        and(
          eq(basketVersions.basketId, baskets.id),
          eq(basketVersions.status, BasketVersionStatus.Active),
        ),
      );
  }

  /** Добавляет операторов и охват маркетов — по одному запросу на всю страницу. */
  private async withDetails(
    executor: DbExecutor,
    rows: readonly BasketQueryRow[],
  ): Promise<BasketRecord[]> {
    if (rows.length === 0) {
      return [];
    }
    const basketIds = rows.map((row) => row.basket.id);
    const coverage = await basketCoverage(executor, basketIds);
    const operators = await executor
      .select({
        basketId: basketOperators.basketId,
        id: users.id,
        fullName: users.fullName,
      })
      .from(basketOperators)
      .innerJoin(users, eq(users.id, basketOperators.operatorId))
      .where(
        and(
          inArray(basketOperators.basketId, basketIds),
          isNull(users.archivedAt),
        ),
      )
      .orderBy(asc(users.fullName), asc(users.id));
    const byBasket = Map.groupBy(operators, (operator) => operator.basketId);
    return rows.map((row) => ({
      ...row,
      itemsCount: row.version === null ? 0 : row.itemsCount,
      coverage: coverage.get(row.basket.id) ?? EMPTY_COVERAGE,
      operators: byBasket.get(row.basket.id) ?? [],
    }));
  }

  private archiveCondition(filter: BasketArchiveFilter): SQL | undefined {
    switch (filter) {
      case BasketArchiveFilter.Active:
        return isNull(baskets.archivedAt);
      case BasketArchiveFilter.Archived:
        return isNotNull(baskets.archivedAt);
      case BasketArchiveFilter.All:
        return undefined;
    }
  }

  private search(value: string | undefined): SQL | undefined {
    if (value === undefined) {
      return undefined;
    }
    const pattern = containsPattern(value);
    return or(ilike(baskets.code, pattern), ilike(baskets.name, pattern));
  }
}
