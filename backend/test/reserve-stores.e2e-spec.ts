import { HttpStatus } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { ReserveMode, RowAvailability, StoreRole } from '../src/common/enums';
import { MS_PER_MINUTE } from '../src/common/time/clock';
import {
  basketStores,
  stores,
  taskRows,
  tasks,
  waveCompetitors,
  waves,
} from '../src/database/schema';
import { StoreDetailSchema } from '../src/modules/locations/stores/dto/store.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  type AppRowsFixture,
  CURRENT_WAVE_START,
  seedAppRowsFixture,
} from './fixtures/app-rows-fixture';
import { APP_API, appRowsClient, operatorToken } from './utils/app-rows-client';
import {
  ADMIN_ORIGIN,
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

const STORES_PATH = '/api/v1/admin/stores';

describe('Primary and reserve stores (BE-2.18, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let fx: AppRowsFixture;
  let superadmin: string;
  let token: string;
  let primaryStoreId: string;
  let reserveStoreId: string;

  const setRole = async (storeId: string, body: object) =>
    StoreDetailSchema.parse(
      (
        await request(ctx.app.getHttpServer())
          .put(`${STORES_PATH}/${storeId}/role`)
          .set(HttpHeader.Cookie, superadmin)
          .set(HttpHeader.Origin, ADMIN_ORIGIN)
          .send(body)
          .expect(HttpStatus.OK)
      ).body,
    );
  const app = (path: string) =>
    request(ctx.app.getHttpServer())
      .post(`${APP_API}${path}`)
      .set(HttpHeader.Authorization, `Bearer ${token}`)
      .send({});
  const reserveTasks = () =>
    ctx.database.db
      .select()
      .from(tasks)
      .where(
        and(
          eq(tasks.waveId, fx.task.waveId),
          eq(tasks.storeId, reserveStoreId),
        ),
      );

  beforeAll(async () => {
    ctx = await createDbTestApp();
    ctx.clock.set(new Date(CURRENT_WAVE_START.getTime() + 60 * MS_PER_MINUTE));
    fx = await seedAppRowsFixture(ctx);
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
    token = await operatorToken(ctx, fx.operators.a);

    const { db } = ctx.database;
    const [primary] = await db
      .select()
      .from(tasks)
      .innerJoin(stores, eq(stores.id, tasks.storeId))
      .where(eq(tasks.id, fx.task.id));
    const [wave] = await db
      .select()
      .from(waves)
      .where(eq(waves.id, fx.task.waveId));
    if (!primary || !wave) throw new Error('fixture without the primary task');
    primaryStoreId = primary.stores.id;
    const [reserve] = await db
      .insert(stores)
      .values({
        chainId: primary.stores.chainId,
        cityId: primary.stores.cityId,
        name: 'Makro Сергели',
      })
      .returning();
    reserveStoreId = reserve?.id ?? '';
    await db
      .insert(basketStores)
      .values({ basketId: wave.basketId, storeId: reserveStoreId });
    await db
      .insert(waveCompetitors)
      .values({ waveId: wave.id, chainId: primary.stores.chainId });
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('a store becomes a reserve, by default «only missing SKUs»', async () => {
    const store = await setRole(reserveStoreId, { role: StoreRole.Reserve });
    expect(store).toMatchObject({
      role: StoreRole.Reserve,
      reserve_mode: ReserveMode.MissingOnly,
    });
  });

  it('when the primary is collected, the reserve gets a task with the SKUs missing there — once', async () => {
    await app(`/tasks/${fx.task.id}/take`).expect(HttpStatus.OK);
    const rows = appRowsClient(ctx.app, token);
    await rows
      .patch(fx.rows.milk, {
        version: 1,
        availability: RowAvailability.OutOfStock,
      })
      .expect(HttpStatus.OK);
    await rows
      .patch(fx.rows.bread, {
        version: 1,
        availability: RowAvailability.InStock,
        shelf_price: 5_100,
      })
      .expect(HttpStatus.OK);
    expect(await reserveTasks()).toHaveLength(0);

    await app(`/tasks/${fx.task.id}/finish`).expect(HttpStatus.OK);
    const [reserveTask] = await reserveTasks();
    expect(reserveTask).toBeDefined();
    const reserveRows = await ctx.database.db
      .select()
      .from(taskRows)
      .where(eq(taskRows.taskId, reserveTask?.id ?? ''));
    const [milk] = await ctx.database.db
      .select()
      .from(taskRows)
      .where(eq(taskRows.id, fx.rows.milk));
    expect(reserveRows.map((row) => row.skuId)).toEqual([milk?.skuId]);

    await app(`/tasks/${fx.task.id}/finish`).expect(HttpStatus.OK);
    expect(await reserveTasks()).toHaveLength(1);
  });

  it('making another store primary demotes the previous primary of the chain in the region', async () => {
    await setRole(reserveStoreId, { role: StoreRole.Primary });
    const [previous] = await ctx.database.db
      .select()
      .from(stores)
      .where(eq(stores.id, primaryStoreId));
    expect(previous).toMatchObject({
      role: StoreRole.Reserve,
      reserveMode: ReserveMode.MissingOnly,
    });
  });

  it('reserve_mode is rejected for a primary store', async () => {
    await request(ctx.app.getHttpServer())
      .put(`${STORES_PATH}/${reserveStoreId}/role`)
      .set(HttpHeader.Cookie, superadmin)
      .set(HttpHeader.Origin, ADMIN_ORIGIN)
      .send({ role: StoreRole.Primary, reserve_mode: ReserveMode.Full })
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
  });
});
