import { HttpStatus } from '@nestjs/common';
import { ErrorResponseSchema } from '../src/common/dto/error-response.dto';
import { RowStatus } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { MS_PER_MINUTE } from '../src/common/time/clock';
import { TaskRowsResponseSchema } from '../src/modules/app-rows/dto/task-rows.dto';
import {
  type AppRowsFixture,
  CURRENT_WAVE_START,
  seedAppRowsFixture,
} from './fixtures/app-rows-fixture';
import {
  type AppRowsClient,
  appRowsClient,
  operatorToken,
} from './utils/app-rows-client';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
} from './utils/create-db-test-app';

const errorCode = (body: unknown) => ErrorResponseSchema.parse(body).code;

describe('Mini App rows: list and access (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let fx: AppRowsFixture;
  let a: AppRowsClient;
  let b: AppRowsClient;

  beforeAll(async () => {
    ctx = await createDbTestApp();
    ctx.clock.set(new Date(CURRENT_WAVE_START.getTime() + 60 * MS_PER_MINUTE));
    fx = await seedAppRowsFixture(ctx);
    a = appRowsClient(ctx.app, await operatorToken(ctx, fx.operators.a));
    b = appRowsClient(ctx.app, await operatorToken(ctx, fx.operators.b));
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('lists rows with previous prices, categories and editability', async () => {
    const list = TaskRowsResponseSchema.parse(
      (await a.list(fx.task.id).expect(HttpStatus.OK)).body,
    );
    expect(list.rows).toHaveLength(5);
    expect(list.categories.map((c) => c.total).sort()).toEqual([2, 3]);
    const byId = new Map(list.rows.map((row) => [row.id, row]));
    expect(byId.get(fx.rows.milk)?.previous?.shelf_price).toBe(14_500);
    expect(byId.get(fx.rows.milk)?.sku.spec).toBe('Только в бутылке');
    expect(byId.get(fx.rows.kefir)?.previous?.shelf_price).toBe(8_000);
    expect(byId.get(fx.rows.bread)?.previous?.shelf_price).toBe(5_000);
    expect(byId.get(fx.rows.salt)?.previous).toBeNull();
    expect(byId.get(fx.rows.checked)?.editable).toBe(false);
    expect(JSON.stringify(list)).not.toMatch(/purchase|sales_volume|turnover/);
  });

  it('filters by category, status and search', async () => {
    const bread = TaskRowsResponseSchema.parse(
      (
        await a
          .list(fx.task.id, `?category_id=${fx.categoryIds.bread}`)
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(bread.rows.map((row) => row.id).sort()).toEqual(
      [fx.rows.bread, fx.rows.salt].sort(),
    );
    const checked = TaskRowsResponseSchema.parse(
      (
        await a
          .list(fx.task.id, `?status=${RowStatus.OfficeChecked}`)
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(checked.rows.map((row) => row.id)).toEqual([fx.rows.checked]);
    const search = TaskRowsResponseSchema.parse(
      (
        await a
          .list(fx.task.id, `?q=${encodeURIComponent('кефир')}`)
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(search.rows.map((row) => row.id)).toEqual([fx.rows.kefir]);
  });

  it('hides tasks of other operators and other regions', async () => {
    const res = await b.list(fx.task.id).expect(HttpStatus.FORBIDDEN);
    expect(errorCode(res.body)).toBe(ErrorCode.TASK_NOT_AVAILABLE);
    const free = await a.list(fx.freeTaskId).expect(HttpStatus.FORBIDDEN);
    expect(errorCode(free.body)).toBe(ErrorCode.TASK_NOT_AVAILABLE);
  });

  it('refuses writes without my lock', async () => {
    const res = await a
      .patch(fx.rows.milk, { version: 1, availability: 'in', shelf_price: 1 })
      .expect(HttpStatus.CONFLICT);
    expect(errorCode(res.body)).toBe(ErrorCode.TASK_NOT_LOCKED_BY_YOU);
  });
});
