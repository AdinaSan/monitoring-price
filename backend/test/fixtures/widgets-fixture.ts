import { and, eq } from 'drizzle-orm';
import {
  ChangeSource,
  PromoIndexRule,
  RowAvailability,
  RowEventAction,
  RowStatus,
} from '../../src/common/enums';
import {
  promoTypes,
  rowEvents,
  stores,
  taskRows,
  tasks,
} from '../../src/database/schema';
import type { DbTestApp } from '../utils/create-db-test-app';
import { one } from './app-rows-catalog';
import {
  type DashboardFixture,
  seedDashboardFixture,
} from './dashboard-fixture';

export interface WidgetsFixture extends DashboardFixture {
  skus: { milk: string; kefir: string };
  promoTypeId: string;
  makroChainId: string;
}

/**
 * Данные виджетов и истории промо поверх `seedDashboardFixture` (W49–W51 KVI, Makro):
 * молоко в Чиланзаре — W49 13 000, W50 14 500 по акции (регулярная 16 900), W51 14 000;
 * в Самарканде W51 — 15 000 по акции «2+1» до 20.12; кефир — W49 8 000, W50 9 000;
 * офис вернул кефир W51 оператору A на доработку (событие `return`).
 */
export async function seedWidgetsFixture(
  ctx: DbTestApp,
): Promise<WidgetsFixture> {
  const fx = await seedDashboardFixture(ctx);
  const { db } = ctx.database;
  const promoType = one(
    await db
      .insert(promoTypes)
      .values({
        code: 'two_plus_one',
        nameRu: '2+1',
        nameUz: '2+1',
        nameEn: '2+1',
        indexRule: PromoIndexRule.Count,
        paidQty: 2,
        freeQty: 1,
      })
      .returning(),
  );
  const milkRow = one(
    await db
      .select({ skuId: taskRows.skuId, storeId: taskRows.storeId })
      .from(taskRows)
      .where(eq(taskRows.id, fx.rows.milk)),
  );
  const kefirRow = one(
    await db
      .select({ skuId: taskRows.skuId })
      .from(taskRows)
      .where(eq(taskRows.id, fx.rows.kefir)),
  );
  const w50Milk = one(
    await db
      .select({ id: taskRows.id })
      .from(taskRows)
      .where(
        and(
          eq(taskRows.taskId, fx.w50TaskId),
          eq(taskRows.skuId, milkRow.skuId),
        ),
      ),
  );
  await db
    .update(taskRows)
    .set({ isPromo: true })
    .where(eq(taskRows.id, w50Milk.id));
  await db
    .update(taskRows)
    .set({
      isPromo: true,
      promoTypeId: promoType.id,
      promoUntil: '2026-12-20',
      availability: RowAvailability.InStock,
      status: RowStatus.Entered,
    })
    .where(eq(taskRows.id, fx.freeTaskRowId));
  await db.insert(rowEvents).values({
    rowId: fx.rows.kefir,
    actorId: null,
    action: RowEventAction.Return,
    source: ChangeSource.Admin,
    reason: 'price',
    rowVersion: 2,
  });
  const chain = one(
    await db
      .select({ chainId: stores.chainId })
      .from(tasks)
      .innerJoin(stores, eq(stores.id, tasks.storeId))
      .where(eq(tasks.id, fx.task.id)),
  );
  return {
    ...fx,
    skus: { milk: milkRow.skuId, kefir: kefirRow.skuId },
    promoTypeId: promoType.id,
    makroChainId: chain.chainId,
  };
}
