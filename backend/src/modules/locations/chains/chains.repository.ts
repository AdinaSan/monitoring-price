import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  count,
  eq,
  ilike,
  inArray,
  isNull,
  type SQL,
  sql,
} from 'drizzle-orm';
import type { ChainKind } from '../../../common/enums';
import { DRIZZLE } from '../../../database/database.constants';
import type { Database, DbExecutor } from '../../../database/database.types';
import { chains, stores } from '../../../database/schema';
import { likePattern } from '../shared/location-errors';
import { type RecordStatus, statusCondition } from '../shared/record-status';

const CHAIN_COLUMNS = {
  id: chains.id,
  name: chains.name,
  kind: chains.kind,
  pricesDiffer: chains.pricesDiffer,
  archivedAt: chains.archivedAt,
  /* Литеральные имена: в запросе по одной таблице Drizzle убирает квалификацию колонок. */
  storesCount: sql<number>`(select count(*)::int from stores s where s.chain_id = "chains"."id" and s.archived_at is null)`,
};

export type ChainRow = NonNullable<
  Awaited<ReturnType<ChainsRepository['find']>>
>;

export interface ChainListFilter {
  kind?: ChainKind;
  search?: string;
  ids?: readonly string[];
  status: RecordStatus;
  limit: number;
  offset: number;
}

export interface ChainValues {
  name: string;
  kind: ChainKind;
  pricesDiffer: boolean;
  updatedBy: string;
}

@Injectable()
export class ChainsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async list(filter: ChainListFilter) {
    const where = and(
      statusCondition(chains.archivedAt, filter.status),
      filter.kind === undefined ? undefined : eq(chains.kind, filter.kind),
      filter.search === undefined
        ? undefined
        : ilike(chains.name, likePattern(filter.search)),
      filter.ids === undefined
        ? undefined
        : inArray(chains.id, [...filter.ids]),
    );
    const [rows, [total]] = await Promise.all([
      this.select(where).limit(filter.limit).offset(filter.offset),
      this.db.select({ value: count() }).from(chains).where(where),
    ]);
    return { rows, total: total?.value ?? 0 };
  }

  async find(id: string, executor: DbExecutor = this.db) {
    const [row] = await this.select(eq(chains.id, id), executor);
    return row;
  }

  async insert(values: ChainValues, executor: DbExecutor): Promise<string> {
    const [row] = await executor
      .insert(chains)
      .values(values)
      .returning({ id: chains.id });
    if (!row) {
      throw new Error('Chain insert returned no row');
    }
    return row.id;
  }

  async update(
    id: string,
    values: Partial<ChainValues>,
    executor: DbExecutor,
  ): Promise<void> {
    await executor.update(chains).set(values).where(eq(chains.id, id));
  }

  async setArchived(
    id: string,
    archivedAt: Date | null,
    updatedBy: string,
    executor: DbExecutor,
  ): Promise<void> {
    await executor
      .update(chains)
      .set({ archivedAt, updatedBy })
      .where(eq(chains.id, id));
  }

  /** Архивирует действующие маркеты сети; возвращает их id (для аудита). Строки не удаляются. */
  async archiveStores(
    chainId: string,
    archivedAt: Date,
    updatedBy: string,
    executor: DbExecutor,
  ): Promise<string[]> {
    const rows = await executor
      .update(stores)
      .set({ archivedAt, updatedBy })
      .where(and(eq(stores.chainId, chainId), isNull(stores.archivedAt)))
      .returning({ id: stores.id });
    return rows.map((row) => row.id);
  }

  /** Конкуренты по id в порядке списка (вид, название). */
  findMany(ids: readonly string[], executor: DbExecutor = this.db) {
    return this.select(inArray(chains.id, [...ids]), executor);
  }

  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  private select(condition: SQL | undefined, executor: DbExecutor = this.db) {
    return executor
      .select(CHAIN_COLUMNS)
      .from(chains)
      .where(condition)
      .orderBy(asc(chains.kind), asc(chains.name), asc(chains.id));
  }
}
