import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  gt,
  inArray,
  isNull,
  lte,
  ne,
  or,
} from 'drizzle-orm';
import { MarketStatus, RowStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import {
  baskets,
  chains,
  skus,
  stores,
  taskLocks,
  taskRows,
  tasks,
  users,
  waves,
} from '../../database/schema';
import { visibleTasksOf } from '../wave-weeks/task-visibility';
import type { WaveVisibility } from '../wave-weeks/wave-weeks.repository';

/** Статусы, при которых маркет может требовать внимания и до срока волны. */
const ALWAYS_CHECKED: readonly MarketStatus[] = [
  MarketStatus.Rework,
  MarketStatus.InProgress,
  MarketStatus.NotCollected,
];

const store = {
  id: stores.id,
  name: stores.name,
  chainName: chains.name,
  kind: chains.kind,
};

/** «Требуют внимания» (BE-5.09): строки «Внимание» и проблемные маркеты выбранной волны. */
@Injectable()
export class DashboardAttentionRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** Строки «Внимание» — новые первыми, не больше `limit`, и их общее число. */
  async rows(
    waveIds: readonly string[],
    visibility: WaveVisibility,
    limit: number,
  ) {
    const where = and(
      visibleTasksOf(waveIds, visibility),
      eq(taskRows.status, RowStatus.Attention),
    );
    const [items, [total]] = await Promise.all([
      this.db
        .select({
          id: taskRows.id,
          version: taskRows.version,
          taskId: taskRows.taskId,
          waveId: tasks.waveId,
          regionId: tasks.regionId,
          status: taskRows.status,
          warnings: taskRows.warnings,
          shelfPrice: taskRows.shelfPrice,
          enteredAt: taskRows.enteredAt,
          sku: { id: skus.id, code: skus.code, name: skus.name },
          store,
          operatorId: taskRows.enteredBy,
          operatorName: users.fullName,
        })
        .from(taskRows)
        .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
        .innerJoin(skus, eq(skus.id, taskRows.skuId))
        .innerJoin(stores, eq(stores.id, taskRows.storeId))
        .innerJoin(chains, eq(chains.id, stores.chainId))
        .leftJoin(users, eq(users.id, taskRows.enteredBy))
        .where(where)
        .orderBy(desc(taskRows.enteredAt), asc(taskRows.id))
        .limit(limit),
      this.db
        .select({ value: count() })
        .from(taskRows)
        .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
        .where(where),
    ]);
    return { items, total: total?.value ?? 0 };
  }

  /** Маркеты, которые могут требовать внимания; причины считает `marketAttention`. */
  markets(waveIds: readonly string[], visibility: WaveVisibility, now: Date) {
    const activeLock = exists(
      this.db
        .select({ id: taskLocks.id })
        .from(taskLocks)
        .where(
          and(
            eq(taskLocks.taskId, tasks.id),
            isNull(taskLocks.releasedAt),
            gt(taskLocks.expiresAt, now),
          ),
        ),
    );
    return this.db
      .select({
        taskId: tasks.id,
        version: tasks.version,
        status: tasks.status,
        regionId: tasks.regionId,
        waveId: waves.id,
        waveStartsAt: waves.startsAt,
        waveEndsAt: waves.endsAt,
        hasActiveLock: activeLock.mapWith(Boolean),
        store,
        basket: { id: baskets.id, code: baskets.code, name: baskets.name },
        operatorId: tasks.operatorId,
        operatorName: users.fullName,
      })
      .from(tasks)
      .innerJoin(waves, eq(waves.id, tasks.waveId))
      .innerJoin(baskets, eq(baskets.id, waves.basketId))
      .innerJoin(stores, eq(stores.id, tasks.storeId))
      .innerJoin(chains, eq(chains.id, stores.chainId))
      .leftJoin(users, eq(users.id, tasks.operatorId))
      .where(
        and(
          visibleTasksOf(waveIds, visibility),
          or(
            inArray(tasks.status, [...ALWAYS_CHECKED]),
            and(
              lte(waves.endsAt, now),
              ne(tasks.status, MarketStatus.Approved),
            ),
          ),
        ),
      )
      .orderBy(
        asc(chains.name),
        asc(stores.name),
        asc(baskets.code),
        asc(waves.startsAt),
        asc(tasks.id),
      );
  }
}
