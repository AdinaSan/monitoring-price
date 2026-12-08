import { HttpStatus } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { ErrorResponseSchema } from '../src/common/dto/error-response.dto';
import { ChainKind, RowAvailability, RowStatus } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { addMs, MS_PER_MINUTE } from '../src/common/time/clock';
import { chains } from '../src/database/schema';
import { AppRowSchema } from '../src/modules/app-rows/dto/app-row.dto';
import { TaskRowsResponseSchema } from '../src/modules/app-rows/dto/task-rows.dto';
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

const errorOf = (body: unknown) => ErrorResponseSchema.parse(body);
const NOTHING_MATCHES = 'несуществующий товар';

/**
 * ТЗ §11, Mini App: «Пустая цена при „Есть“» (ошибка, строка не внесена), «Базар: мин. больше
 * макс.» (ошибка, средняя не считается), «Пустой поиск» (пустой список — экран «Ничего не найдено»).
 * Маркет фикстуры переводится в базар: сеть Makro получает вид `bazaar`.
 */
describe('Negative scenarios: row input (§11, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let fx: AppRowsFixture;
  let a: AppRowsClient;

  const rowOf = async (rowId: string) => {
    const list = TaskRowsResponseSchema.parse(
      (await a.list(fx.task.id).expect(HttpStatus.OK)).body,
    );
    const row = list.rows.find((item) => item.id === rowId);
    if (row === undefined) throw new Error(`row ${rowId} not in list`);
    return row;
  };

  beforeAll(async () => {
    ctx = await createDbTestApp();
    ctx.clock.set(addMs(CURRENT_WAVE_START, 60 * MS_PER_MINUTE));
    fx = await seedAppRowsFixture(ctx);
    a = appRowsClient(ctx.app, await operatorToken(ctx, fx.operators.a));
    await insertLock(ctx, fx.task.id, fx.operators.a);
    await ctx.database.db
      .update(chains)
      .set({ kind: ChainKind.Bazaar })
      .where(eq(chains.name, 'Makro'));
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('«Есть» without a price is a validation error; the row stays not entered', async () => {
    const before = await rowOf(fx.rows.salt);
    const res = await a
      .patch(fx.rows.salt, {
        version: before.version,
        availability: RowAvailability.InStock,
      })
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(errorOf(res.body).code).toBe(ErrorCode.VALIDATION_FAILED);
    expect(await rowOf(fx.rows.salt)).toMatchObject({
      status: RowStatus.NotMarked,
      version: before.version,
      shelf_price: null,
    });
  });

  it('bazaar: min greater than max is refused and no average is stored', async () => {
    const before = await rowOf(fx.rows.kefir);
    const res = await a
      .patch(fx.rows.kefir, {
        version: before.version,
        availability: RowAvailability.InStock,
        bazaar: { min_price: 9_000, max_price: 7_000 },
      })
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    const error = errorOf(res.body);
    expect(error.code).toBe(ErrorCode.VALIDATION_FAILED);
    expect(JSON.stringify(error.details)).toContain('min_price');
    expect(await rowOf(fx.rows.kefir)).toMatchObject({
      status: RowStatus.NotMarked,
      version: before.version,
      shelf_price: null,
    });
  });

  it('bazaar: a valid range stores the average as the shelf price', async () => {
    const before = await rowOf(fx.rows.kefir);
    const row = AppRowSchema.parse(
      (
        await a
          .patch(fx.rows.kefir, {
            version: before.version,
            availability: RowAvailability.InStock,
            bazaar: { min_price: 7_000, max_price: 9_000 },
          })
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(row).toMatchObject({
      shelf_price: 8_000,
      bazaar: { min_price: 7_000, max_price: 9_000 },
    });
  });

  it('a search without matches answers an empty list, not an error', async () => {
    const res = TaskRowsResponseSchema.parse(
      (
        await a
          .list(fx.task.id, `?q=${encodeURIComponent(NOTHING_MATCHES)}`)
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(res.rows).toEqual([]);
  });
});
