import { HttpStatus } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { RowAvailability, RowStatus, RowWarning } from '../src/common/enums';
import { MS_PER_MINUTE } from '../src/common/time/clock';
import {
  basketItems,
  ourStorePrices,
  ourStores,
  stores,
  taskRows,
} from '../src/database/schema';
import { AppRowSchema } from '../src/modules/app-rows/dto/app-row.dto';
import {
  type AppRowsFixture,
  CURRENT_WAVE_START,
  seedAppRowsFixture,
} from './fixtures/app-rows-fixture';
import {
  type AppRowsClient,
  appRowsClient,
  insertLock,
  operatorToken,
} from './utils/app-rows-client';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
} from './utils/create-db-test-app';

/** Цена Korzinka по корзине для соли и кефира, сум. */
const BASKET_PRICE = 12_345;
/** Опечатка оператора: лишний ноль, сум. */
const TYPO_PRICE = 130_000;
/** Цена парного зонального магазина Korzinka для кефира (K097 у базара), сум. */
const ZONE_PRICE = 4_000;

describe('Mini App rows: price far from Korzinka (BE-4.12, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let fx: AppRowsFixture;
  let a: AppRowsClient;

  const basketItemOf = async (rowId: string) => {
    const [row] = await ctx.database.db
      .select({ skuId: taskRows.skuId, storeId: taskRows.storeId })
      .from(taskRows)
      .where(eq(taskRows.id, rowId));
    const [item] = await ctx.database.db
      .select()
      .from(basketItems)
      .where(eq(basketItems.skuId, row?.skuId ?? ''));
    return { item, storeId: row?.storeId ?? '' };
  };

  const save = async (rowId: string, shelfPrice: number) =>
    AppRowSchema.parse(
      (
        await a
          .patch(rowId, {
            version: 1,
            availability: RowAvailability.InStock,
            shelf_price: shelfPrice,
          })
          .expect(HttpStatus.OK)
      ).body,
    );

  beforeAll(async () => {
    ctx = await createDbTestApp();
    ctx.clock.set(new Date(CURRENT_WAVE_START.getTime() + 60 * MS_PER_MINUTE));
    fx = await seedAppRowsFixture(ctx);
    a = appRowsClient(ctx.app, await operatorToken(ctx, fx.operators.a));
    await insertLock(ctx, fx.task.id, fx.operators.a);

    const { db } = ctx.database;
    for (const rowId of [fx.rows.salt, fx.rows.kefir]) {
      const { item } = await basketItemOf(rowId);
      await db
        .update(basketItems)
        .set({ ourPrice: BASKET_PRICE })
        .where(eq(basketItems.id, item?.id ?? ''));
    }
    const { item: kefir, storeId } = await basketItemOf(fx.rows.kefir);
    const [store] = await db
      .select()
      .from(stores)
      .where(eq(stores.id, storeId));
    const [zone] = await db
      .insert(ourStores)
      .values({
        code: 'K097',
        name: 'Korzinka Фархадский',
        cityId: store?.cityId ?? '',
      })
      .returning();
    await db
      .update(stores)
      .set({ ourStoreId: zone?.id ?? null })
      .where(eq(stores.id, storeId));
    await db.insert(ourStorePrices).values({
      basketItemId: kefir?.id ?? '',
      ourStoreId: zone?.id ?? '',
      price: ZONE_PRICE,
    });
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('first wave without a previous price: ×10 typo is caught against the basket price', async () => {
    const row = await save(fx.rows.salt, TYPO_PRICE);
    expect(row.status).toBe(RowStatus.Attention);
    expect(row.warnings).toEqual([RowWarning.OurPriceGap]);
    expect(row.photo_requested).toBe(true);
  });

  it('a market paired with a zonal Korzinka store is compared with that store price', async () => {
    const row = await save(fx.rows.kefir, 8_500);
    expect(row.warnings).toEqual([RowWarning.OurPriceGap]);
  });

  it('the Korzinka price never reaches the operator API', async () => {
    const res = await a.list(fx.task.id).expect(HttpStatus.OK);
    expect(JSON.stringify(res.body)).not.toContain(String(BASKET_PRICE));
  });
});
