import { and, asc, eq } from 'drizzle-orm';
import {
  MarketStatus,
  RowAvailability,
  RowStatus,
} from '../../src/common/enums';
import { addMs, MS_PER_DAY } from '../../src/common/time/clock';
import { taskRows, tasks, waves } from '../../src/database/schema';
import type { DbTestApp } from '../utils/create-db-test-app';

export interface SameWeekCollection {
  waveId: string;
  taskId: string;
}

/**
 * Ещё один сбор той же корзины в той же ISO-неделе, что `sourceWave`: стартует на `daysLater` дней
 * позже, тот же маркет и те же SKU. `prices` — цены первых SKU корзины, остальные не отмечены.
 */
export async function seedSameWeekCollection(
  ctx: DbTestApp,
  sourceWave: string,
  options: {
    daysLater: number;
    status: MarketStatus;
    prices?: readonly number[];
  },
): Promise<SameWeekCollection> {
  const { db } = ctx.database;
  const [source] = await db
    .select()
    .from(waves)
    .where(eq(waves.id, sourceWave));
  const [market] = await db
    .select()
    .from(tasks)
    .where(
      and(
        eq(tasks.waveId, sourceWave),
        eq(tasks.regionId, ctx.fixtures.regions.tashkent),
      ),
    )
    .orderBy(asc(tasks.id));
  if (source === undefined || market === undefined) {
    throw new Error(`Wave ${sourceWave} with a Tashkent market is not seeded`);
  }
  const shiftMs = options.daysLater * MS_PER_DAY;
  const [wave] = await db
    .insert(waves)
    .values({
      basketId: source.basketId,
      basketVersionId: source.basketVersionId,
      isoYear: source.isoYear,
      number: source.number,
      startsAt: addMs(source.startsAt, shiftMs),
      endsAt: addMs(source.endsAt, shiftMs),
      weightsFrozenAt: source.weightsFrozenAt,
    })
    .returning();
  const [task] = await db
    .insert(tasks)
    .values({
      waveId: wave?.id ?? '',
      storeId: market.storeId,
      regionId: market.regionId,
      operatorId: market.operatorId,
      assignmentKind: market.assignmentKind,
      status: options.status,
      approvedAt:
        options.status === MarketStatus.Approved ? source.endsAt : null,
    })
    .returning();
  const rows = await db
    .select()
    .from(taskRows)
    .where(eq(taskRows.taskId, market.id))
    .orderBy(asc(taskRows.id));
  await db.insert(taskRows).values(
    rows.map((row, index) => {
      const shelfPrice = options.prices?.[index] ?? null;
      return {
        taskId: task?.id ?? '',
        basketItemId: row.basketItemId,
        skuId: row.skuId,
        storeId: row.storeId,
        status: shelfPrice === null ? RowStatus.NotMarked : RowStatus.Entered,
        availability: shelfPrice === null ? null : RowAvailability.InStock,
        shelfPrice,
      };
    }),
  );
  return { waveId: wave?.id ?? '', taskId: task?.id ?? '' };
}

/** Офис утвердил маркет сбора: цены входят в официальный PI. */
export async function approveMarket(
  ctx: DbTestApp,
  taskId: string,
): Promise<void> {
  await ctx.database.db
    .update(tasks)
    .set({ status: MarketStatus.Approved, approvedAt: new Date() })
    .where(eq(tasks.id, taskId));
}
