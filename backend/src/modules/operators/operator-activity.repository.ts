import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  count,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  ne,
  sql,
} from 'drizzle-orm';
import { RowStatus } from '../../common/enums';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import {
  baskets,
  chains,
  stores,
  taskLocks,
  taskRows,
  tasks,
  waves,
} from '../../database/schema';

const store = {
  id: stores.id,
  name: stores.name,
  chainName: chains.name,
  kind: chains.kind,
};
const basket = { id: baskets.id, code: baskets.code, name: baskets.name };

/** Пара «оператор — задание волны», в котором он участвовал. */
export interface OperatorTask {
  operatorId: string;
  taskId: string;
}

/** Где операторы сейчас и что делали в волне (BE-5.13): одна выборка на страницу списка. */
@Injectable()
export class OperatorActivityRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** Активные (не истёкшие) блокировки операторов. */
  currentLocks(operatorIds: readonly string[], now: Date) {
    if (operatorIds.length === 0) return Promise.resolve([]);
    return this.db
      .select({
        operatorId: taskLocks.lockedBy,
        taskId: tasks.id,
        store,
        basket,
        lockedAt: taskLocks.lockedAt,
        expiresAt: taskLocks.expiresAt,
      })
      .from(taskLocks)
      .innerJoin(tasks, eq(tasks.id, taskLocks.taskId))
      .innerJoin(waves, eq(waves.id, tasks.waveId))
      .innerJoin(baskets, eq(baskets.id, waves.basketId))
      .innerJoin(stores, eq(stores.id, tasks.storeId))
      .innerJoin(chains, eq(chains.id, stores.chainId))
      .where(
        and(
          inArray(taskLocks.lockedBy, [...operatorIds]),
          isNull(taskLocks.releasedAt),
          gt(taskLocks.expiresAt, now),
        ),
      );
  }

  /** Задания волн, назначенные операторам, собранные ими или взятые ими хотя бы раз. */
  async weekTasks(
    operatorIds: readonly string[],
    waveIds: readonly string[],
  ): Promise<OperatorTask[]> {
    if (operatorIds.length === 0 || waveIds.length === 0) return [];
    const ids = [...operatorIds];
    const inWaves = inArray(tasks.waveId, [...waveIds]);
    const [assigned, collected, locked] = await Promise.all([
      this.db
        .select({ operatorId: tasks.operatorId, taskId: tasks.id })
        .from(tasks)
        .where(and(inWaves, inArray(tasks.operatorId, ids))),
      this.db
        .select({ operatorId: tasks.collectedBy, taskId: tasks.id })
        .from(tasks)
        .where(and(inWaves, inArray(tasks.collectedBy, ids))),
      this.db
        .selectDistinct({ operatorId: taskLocks.lockedBy, taskId: tasks.id })
        .from(taskLocks)
        .innerJoin(tasks, eq(tasks.id, taskLocks.taskId))
        .where(and(inWaves, inArray(taskLocks.lockedBy, ids))),
    ]);
    const seen = new Set<string>();
    const result: OperatorTask[] = [];
    for (const { operatorId, taskId } of [
      ...assigned,
      ...collected,
      ...locked,
    ]) {
      const key = `${operatorId ?? ''}|${taskId}`;
      if (operatorId === null || seen.has(key)) continue;
      seen.add(key);
      result.push({ operatorId, taskId });
    }
    return result;
  }

  /** Отмеченные операторами строки волн и сколько из них с предупреждениями. */
  weekRows(operatorIds: readonly string[], waveIds: readonly string[]) {
    if (operatorIds.length === 0 || waveIds.length === 0) {
      return Promise.resolve([]);
    }
    return this.db
      .select({
        operatorId: taskRows.enteredBy,
        rows: count(),
        withWarnings:
          sql<number>`count(*) filter (where cardinality(${taskRows.warnings}) > 0)`.mapWith(
            Number,
          ),
      })
      .from(taskRows)
      .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
      .where(
        and(
          inArray(tasks.waveId, [...waveIds]),
          inArray(taskRows.enteredBy, [...operatorIds]),
          isNotNull(taskRows.enteredAt),
          ne(taskRows.status, RowStatus.NotMarked),
        ),
      )
      .groupBy(taskRows.enteredBy);
  }

  /** Задания по id — для профиля: маркет, корзина, статус, строки. */
  marketDetails(taskIds: readonly string[]) {
    if (taskIds.length === 0) return Promise.resolve([]);
    const rowsOf = (condition = sql`true`) =>
      sql<number>`(select count(*) from ${taskRows} where ${taskRows.taskId} = ${tasks.id} and ${condition})`.mapWith(
        Number,
      );
    return this.db
      .select({
        taskId: tasks.id,
        waveId: tasks.waveId,
        regionId: tasks.regionId,
        status: tasks.status,
        operatorId: tasks.operatorId,
        assignmentKind: tasks.assignmentKind,
        store,
        basket,
        rowsTotal: rowsOf(),
        rowsMarked: rowsOf(sql`${taskRows.status} <> ${RowStatus.NotMarked}`),
      })
      .from(tasks)
      .innerJoin(waves, eq(waves.id, tasks.waveId))
      .innerJoin(baskets, eq(baskets.id, waves.basketId))
      .innerJoin(stores, eq(stores.id, tasks.storeId))
      .innerJoin(chains, eq(chains.id, stores.chainId))
      .where(inArray(tasks.id, [...taskIds]))
      .orderBy(asc(chains.name), asc(stores.name), asc(baskets.code));
  }
}
