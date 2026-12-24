import { HttpStatus } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { RowAvailability, RowStatus } from '../src/common/enums';
import { taskRows, tasks, waves } from '../src/database/schema';
import { BasketCostWidgetSchema } from '../src/modules/widgets/types/basket-cost/basket-cost.dto';
import { PromoShareWidgetSchema } from '../src/modules/widgets/types/promo-share/promo-share.dto';
import { RegionComparisonWidgetSchema } from '../src/modules/widgets/types/region-comparison/region-comparison.dto';
import { TopRisersWidgetSchema } from '../src/modules/widgets/types/top-risers/top-risers.dto';
import { WaveCoverageWidgetSchema } from '../src/modules/widgets/types/wave-coverage/wave-coverage.dto';
import { WidgetEmptyReason } from '../src/modules/widgets/widget.enums';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  seedWidgetsFixture,
  type WidgetsFixture,
} from './fixtures/widgets-fixture';
import { adminClient } from './utils/admin-client';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { one } from './fixtures/app-rows-catalog';

/** Второй сбор KVI в той же неделе W51: среда, 16 декабря. */
const SECOND_START = new Date('2026-12-16T00:00:00+05:00');
const SECOND_END = new Date('2026-12-19T00:00:00+05:00');

/** Копия задания Makro из W51 в новом сборе: все строки ещё не отмечены. */
async function seedSecondWave(ctx: DbTestApp, fx: WidgetsFixture) {
  const { db } = ctx.database;
  const first = one(
    await db.select().from(waves).where(eq(waves.id, fx.task.waveId)),
  );
  const firstTask = one(
    await db.select().from(tasks).where(eq(tasks.id, fx.task.id)),
  );
  const wave = one(
    await db
      .insert(waves)
      .values({
        basketId: first.basketId,
        basketVersionId: first.basketVersionId,
        isoYear: first.isoYear,
        number: first.number,
        startsAt: SECOND_START,
        endsAt: SECOND_END,
        weightsFrozenAt: SECOND_START,
      })
      .returning(),
  );
  const task = one(
    await db
      .insert(tasks)
      .values({
        waveId: wave.id,
        storeId: firstTask.storeId,
        regionId: firstTask.regionId,
        operatorId: firstTask.operatorId,
        assignmentKind: firstTask.assignmentKind,
      })
      .returning(),
  );
  const rows = await db
    .select()
    .from(taskRows)
    .where(eq(taskRows.taskId, firstTask.id));
  await db.insert(taskRows).values(
    rows.map((row) => ({
      taskId: task.id,
      basketItemId: row.basketItemId,
      skuId: row.skuId,
      storeId: row.storeId,
      status: RowStatus.NotMarked,
    })),
  );
  return { waveId: wave.id, taskId: task.id };
}

describe('Widgets: two collections of a basket in one week (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let fx: WidgetsFixture;
  let admin: ReturnType<typeof adminClient>;
  let second: { waveId: string; taskId: string };

  beforeAll(async () => {
    ctx = await createDbTestApp();
    fx = await seedWidgetsFixture(ctx);
    second = await seedSecondWave(ctx, fx);
    admin = adminClient(ctx.app, await loginAs(ctx.app, LOGINS.superadmin));
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  const body = async (path: string): Promise<unknown> =>
    (await admin.get(`/widgets/${path}`).expect(HttpStatus.OK)).body;

  const basketId = async () =>
    one(
      await ctx.database.db
        .select({ id: waves.basketId })
        .from(waves)
        .where(eq(waves.id, fx.task.waveId)),
    ).id;

  it('keeps the complete basket cost point while the new collection is empty', async () => {
    const cost = BasketCostWidgetSchema.parse(await body('basket_cost'));
    expect(cost.baskets[0]?.points).toEqual([
      { cost: 26_000, skus_found: 3, skus_total: 5 },
      { cost: 23_500, skus_found: 2, skus_total: 5 },
      { cost: 34_500, skus_found: 2, skus_total: 5 },
    ]);
  });

  it('returns one entry per collection with its id and dates', async () => {
    const coverage = WaveCoverageWidgetSchema.parse(
      await body('wave_coverage'),
    );
    expect(coverage.baskets.map((item) => item.wave_id)).toEqual([
      fx.task.waveId,
      second.waveId,
    ]);
    expect(coverage.baskets[1]).toMatchObject({
      starts_at: SECOND_START.toISOString(),
      ends_at: SECOND_END.toISOString(),
    });
    const regions = RegionComparisonWidgetSchema.parse(
      await body('region_comparison'),
    );
    expect(regions.baskets.map((item) => item.wave_id)).toEqual([
      fx.task.waveId,
      second.waveId,
    ]);
  });

  it('with a basket filter shows the latest collection that has prices', async () => {
    const id = await basketId();
    const regions = RegionComparisonWidgetSchema.parse(
      await body(`region_comparison?basket_id=${id}`),
    );
    expect(regions.baskets.map((item) => item.wave_id)).toEqual([
      fx.task.waveId,
    ]);
    const coverage = WaveCoverageWidgetSchema.parse(
      await body(`wave_coverage?basket_id=${id}`),
    );
    expect(coverage.baskets.map((item) => item.wave_id)).toEqual([
      second.waveId,
    ]);
  });

  it('says that a fresh collection has no prices yet', async () => {
    const share = PromoShareWidgetSchema.parse(
      await body(`promo_share?wave_id=${second.waveId}`),
    );
    expect(share.empty_reason).toBe(WidgetEmptyReason.NoPrices);
  });

  it('compares one collection of the week with the previous week', async () => {
    const { db } = ctx.database;
    const enter = (skuId: string, shelfPrice: number) =>
      db
        .update(taskRows)
        .set({
          status: RowStatus.Entered,
          availability: RowAvailability.InStock,
          shelfPrice,
        })
        .where(
          and(eq(taskRows.taskId, second.taskId), eq(taskRows.skuId, skuId)),
        );
    await enter(fx.skus.milk, 16_000);
    await enter(fx.skus.kefir, 9_900);

    const risers = TopRisersWidgetSchema.parse(await body('top_risers'));
    expect(
      risers.items.map((item) => [
        item.sku.id,
        item.previous_price,
        item.current_price,
        item.change_percent,
        item.stores,
      ]),
    ).toEqual([
      [fx.skus.milk, 14_500, 16_000, 10.3, 1],
      [fx.skus.kefir, 9_000, 9_900, 10, 1],
    ]);

    const cost = BasketCostWidgetSchema.parse(await body('basket_cost'));
    expect(cost.baskets[0]?.points[2]).toEqual({
      cost: 25_900,
      skus_found: 2,
      skus_total: 5,
    });
  });
});
