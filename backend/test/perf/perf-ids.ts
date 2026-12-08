import { and, asc, eq } from 'drizzle-orm';
import { MarketStatus, RowStatus } from '../../src/common/enums';
import { taskRows, tasks } from '../../src/database/schema';
import { LOGINS } from '../fixtures/admin-fixtures';
import { operatorToken } from '../utils/app-rows-client';
import { type DbTestApp, loginAs } from '../utils/create-db-test-app';
import type { PerfIds } from './perf-scenarios';
import type { PerfCatalog } from './perf-seed-catalog';
import { currentStatusOf, type PerfWaves } from './perf-seed-waves';

/** Идентификаторы и сессии для сценариев по засеянным данным. */
export async function resolvePerfIds(
  ctx: DbTestApp,
  catalog: PerfCatalog,
  waves: PerfWaves,
): Promise<PerfIds> {
  const { db } = ctx.database;
  const wave = waves.currentWaveId;
  const taskOf = async (storeIndex: number) => {
    const storeId = catalog.stores[storeIndex]?.id ?? '';
    const [task] = await db
      .select({ id: tasks.id })
      .from(tasks)
      .where(and(eq(tasks.waveId, wave), eq(tasks.storeId, storeId)));
    if (task === undefined) throw new Error('perf task is missing');
    return task.id;
  };
  const freeRows = async (taskId: string) =>
    (
      await db
        .select({ id: taskRows.id })
        .from(taskRows)
        .where(
          and(
            eq(taskRows.taskId, taskId),
            eq(taskRows.status, RowStatus.NotMarked),
          ),
        )
        .orderBy(asc(taskRows.id))
    ).map((row) => row.id);
  const tokenOf = (storeIndex: number) =>
    operatorToken(
      ctx,
      catalog.operatorIds[storeIndex % catalog.operatorIds.length] ?? '',
    );
  const indexes = catalog.stores.map((_, i) => i);
  const takeIndex = indexes.find(
    (i) => currentStatusOf(i) === MarketStatus.NotStarted,
  );
  if (takeIndex === undefined) throw new Error('no not-started market');
  // Все маркеты «в работе», кроме первого (его строки сохраняет сценарий app.row.save).
  const busy = indexes.filter(
    (i) => i > 0 && currentStatusOf(i) === MarketStatus.InProgress,
  );
  const collectedTasks = await db
    .select({ id: tasks.id })
    .from(tasks)
    .where(
      and(eq(tasks.waveId, wave), eq(tasks.status, MarketStatus.Collected)),
    )
    .orderBy(asc(tasks.id));
  const activeTaskId = await taskOf(0);
  return {
    operatorToken: await tokenOf(0),
    activeTaskId,
    freeRowIds: await freeRows(activeTaskId),
    takerToken: await tokenOf(takeIndex),
    takeTaskId: await taskOf(takeIndex),
    parallel: await Promise.all(
      busy.map(async (i) => ({
        token: await tokenOf(i),
        rowIds: await freeRows(await taskOf(i)),
      })),
    ),
    collected: await Promise.all(
      collectedTasks.map(async (task) => ({
        taskId: task.id,
        rows: await db
          .select({ id: taskRows.id, version: taskRows.version })
          .from(taskRows)
          .where(eq(taskRows.taskId, task.id)),
      })),
    ),
    operatorId: catalog.operatorIds[0] ?? '',
    currentWaveId: wave,
    pastWaveId: waves.pastWaveIds.at(-1) ?? '',
    adminCookie: await loginAs(ctx.app, LOGINS.superadmin),
  };
}
