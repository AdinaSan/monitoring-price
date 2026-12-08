import { randomUUID } from 'node:crypto';
import { HttpStatus } from '@nestjs/common';
import { and, eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { ErrorResponseSchema } from '../src/common/dto/error-response.dto';
import { PackUnit, RowAvailability } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { MS_PER_MINUTE } from '../src/common/time/clock';
import {
  scanEanBindings,
  skus,
  taskLocks,
  taskRows,
  tasks,
} from '../src/database/schema';
import {
  LinkAnalogResponseSchema,
  ScanResultSchema,
} from '../src/modules/scan/dto/scan.dto';
import { ScanFieldError } from '../src/modules/scan/scan.constants';
import {
  type AppRowsFixture,
  CURRENT_WAVE_START,
  seedAppRowsFixture,
} from './fixtures/app-rows-fixture';
import {
  APP_API,
  insertLock,
  LOCK_TIMEOUT_MINUTES,
  operatorToken,
} from './utils/app-rows-client';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
} from './utils/create-db-test-app';

/** Валидные EAN-13 (контрольная цифра GS1). */
const EAN_MILK = '4780000000403';
const EAN_UPC_A = '036000291452';
const EAN_UPC_A_CANONICAL = '0036000291452';
const EAN_ANALOG = '4780098765437';
const EAN_UNKNOWN = '4780012345677';
const EAN_BAD_CHECK_DIGIT = '4780098765430';
const ACTIVITY_GAP_MINUTES = 30;

const errorOf = (body: unknown) => ErrorResponseSchema.parse(body);
const fieldsOf = (body: unknown) => {
  const { details } = errorOf(body);
  return details !== null && 'fields' in details ? details.fields : null;
};

describe('Mini App scanner: lookup and analog binding (BE-7.02, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let fx: AppRowsFixture;
  let tokenA: string;
  let tokenB: string;
  let skuByRow: Map<string, string>;
  let rowBySku: Map<string, string>;

  const http = () => request(ctx.app.getHttpServer());
  const scan = (token: string, taskId: string, ean: string) =>
    http()
      .get(`${APP_API}/tasks/${taskId}/scan/${ean}`)
      .set(HttpHeader.Authorization, `Bearer ${token}`);
  const link = (token: string, taskId: string, ean: string, body: object) =>
    http()
      .post(`${APP_API}/tasks/${taskId}/scan/${ean}/analog`)
      .set(HttpHeader.Authorization, `Bearer ${token}`)
      .send(body);
  const lockOf = async () => {
    const [lock] = await ctx.database.db
      .select()
      .from(taskLocks)
      .where(eq(taskLocks.taskId, fx.task.id));
    return lock;
  };
  const bindings = () => ctx.database.db.select().from(scanEanBindings);

  beforeAll(async () => {
    ctx = await createDbTestApp();
    ctx.clock.set(new Date(CURRENT_WAVE_START.getTime() + 60 * MS_PER_MINUTE));
    fx = await seedAppRowsFixture(ctx);
    tokenA = await operatorToken(ctx, fx.operators.a);
    tokenB = await operatorToken(ctx, fx.operators.b);
    await insertLock(ctx, fx.task.id, fx.operators.a);

    const { db } = ctx.database;
    const rows = await db
      .select({ id: taskRows.id, skuId: taskRows.skuId })
      .from(taskRows)
      .where(eq(taskRows.taskId, fx.task.id));
    skuByRow = new Map(rows.map((row) => [row.id, row.skuId]));
    rowBySku = new Map(rows.map((row) => [row.skuId, row.id]));
    // молоко — EAN-13, кефир — UPC-A из импорта (12 цифр).
    await db
      .update(skus)
      .set({ ean: EAN_MILK })
      .where(eq(skus.id, skuByRow.get(fx.rows.milk) ?? ''));
    await db
      .update(skus)
      .set({ ean: EAN_UPC_A })
      .where(eq(skus.id, skuByRow.get(fx.rows.kefir) ?? ''));
    // тот же маркет-сеть и регион, но другой маркет и оператор: строки по тем же SKU.
    const [other] = await db
      .select({ storeId: tasks.storeId })
      .from(tasks)
      .where(eq(tasks.id, fx.otherTaskId));
    const source = await db
      .select()
      .from(taskRows)
      .where(
        inArray(
          taskRows.id,
          [...skuByRow.keys()].filter((id) => id !== fx.rows.checked),
        ),
      );
    await db.insert(taskRows).values(
      source.map((row) => ({
        taskId: fx.otherTaskId,
        basketItemId: row.basketItemId,
        skuId: row.skuId,
        storeId: other?.storeId ?? '',
      })),
    );
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  describe('GET /app/tasks/{id}/scan/{ean}', () => {
    it('in_basket: matches sku.ean', async () => {
      const res = await scan(tokenA, fx.task.id, EAN_MILK).expect(
        HttpStatus.OK,
      );
      expect(ScanResultSchema.parse(res.body)).toEqual({
        result: 'in_basket',
        ean: EAN_MILK,
        row_id: fx.rows.milk,
        analog: null,
      });
    });

    it('in_basket: UPC-A from the catalog matches its EAN-13 form with a leading zero', async () => {
      const res = await scan(tokenA, fx.task.id, EAN_UPC_A_CANONICAL).expect(
        HttpStatus.OK,
      );
      expect(ScanResultSchema.parse(res.body)).toMatchObject({
        result: 'in_basket',
        row_id: fx.rows.kefir,
      });
    });

    it('not_found: unknown code is 200, not 404', async () => {
      const res = await scan(tokenA, fx.task.id, EAN_UNKNOWN).expect(
        HttpStatus.OK,
      );
      expect(ScanResultSchema.parse(res.body)).toEqual({
        result: 'not_found',
        ean: EAN_UNKNOWN,
        row_id: null,
        analog: null,
      });
    });

    it.each([EAN_BAD_CHECK_DIGIT, '123', '036000291452', 'abcdefghijklm'])(
      '422 ean_invalid for %s',
      async (ean) => {
        const res = await scan(tokenA, fx.task.id, ean).expect(
          HttpStatus.UNPROCESSABLE_ENTITY,
        );
        expect(errorOf(res.body).code).toBe(ErrorCode.VALIDATION_FAILED);
        expect(fieldsOf(res.body)).toEqual([
          expect.objectContaining({
            path: 'ean',
            code: ScanFieldError.EanInvalid,
          }),
        ]);
      },
    );

    it('404 for a missing task, a task of another region and a bad token', async () => {
      const missing = await scan(tokenA, randomUUID(), EAN_MILK).expect(
        HttpStatus.NOT_FOUND,
      );
      expect(errorOf(missing.body).code).toBe(ErrorCode.NOT_FOUND);
      await scan(tokenA, fx.freeTaskId, EAN_MILK).expect(HttpStatus.NOT_FOUND);
      await scan(tokenB, fx.task.id, EAN_MILK).expect(HttpStatus.NOT_FOUND);
      await http()
        .get(`${APP_API}/tasks/${fx.task.id}/scan/${EAN_MILK}`)
        .expect(HttpStatus.UNAUTHORIZED);
    });

    it('does not extend the market lock', async () => {
      const before = await lockOf();
      ctx.clock.advance(ACTIVITY_GAP_MINUTES * MS_PER_MINUTE);
      await scan(tokenA, fx.task.id, EAN_MILK).expect(HttpStatus.OK);
      const after = await lockOf();
      expect(after?.expiresAt.getTime()).toBe(before?.expiresAt.getTime());
      expect(after?.lastActivityAt.getTime()).toBe(
        before?.lastActivityAt.getTime(),
      );
    });
  });

  describe('POST /app/tasks/{id}/scan/{ean}/analog', () => {
    it('422 for a bad ean, an unknown row, a basket ean and a non-uuid row_id', async () => {
      const bad = await link(tokenA, fx.task.id, EAN_BAD_CHECK_DIGIT, {
        row_id: fx.rows.bread,
      }).expect(HttpStatus.UNPROCESSABLE_ENTITY);
      expect(fieldsOf(bad.body)).toEqual([
        expect.objectContaining({ path: 'ean', code: 'ean_invalid' }),
      ]);

      const foreign = await link(tokenA, fx.task.id, EAN_ANALOG, {
        row_id: fx.freeTaskRowId,
      }).expect(HttpStatus.UNPROCESSABLE_ENTITY);
      expect(fieldsOf(foreign.body)).toEqual([
        expect.objectContaining({ path: 'row_id', code: 'row_not_in_task' }),
      ]);

      const inBasket = await link(tokenA, fx.task.id, EAN_MILK, {
        row_id: fx.rows.bread,
      }).expect(HttpStatus.UNPROCESSABLE_ENTITY);
      expect(fieldsOf(inBasket.body)).toEqual([
        expect.objectContaining({ path: 'ean', code: 'ean_in_basket' }),
      ]);
      await link(tokenA, fx.task.id, EAN_UPC_A_CANONICAL, {
        row_id: fx.rows.bread,
      }).expect(HttpStatus.UNPROCESSABLE_ENTITY);

      await link(tokenA, fx.task.id, EAN_ANALOG, {
        row_id: 'not-a-uuid',
      }).expect(HttpStatus.UNPROCESSABLE_ENTITY);
      expect(await bindings()).toHaveLength(0);
    });

    it('409 TASK_NOT_LOCKED_BY_YOU for an assigned operator without a lock', async () => {
      const res = await link(tokenB, fx.otherTaskId, EAN_ANALOG, {
        row_id: rowBySku.get(skuByRow.get(fx.rows.bread) ?? '') ?? randomUUID(),
      }).expect(HttpStatus.CONFLICT);
      expect(errorOf(res.body)).toMatchObject({
        code: ErrorCode.TASK_NOT_LOCKED_BY_YOU,
        details: { task_id: fx.otherTaskId },
      });
      expect(await bindings()).toHaveLength(0);
    });

    it('404 for a task the operator cannot see', async () => {
      await link(tokenA, fx.freeTaskId, EAN_ANALOG, {
        row_id: fx.freeTaskRowId,
      }).expect(HttpStatus.NOT_FOUND);
      await link(tokenB, fx.task.id, EAN_ANALOG, {
        row_id: fx.rows.bread,
      }).expect(HttpStatus.NOT_FOUND);
    });

    it('binds the code, extends the lock, then GET answers analog', async () => {
      ctx.clock.advance(ACTIVITY_GAP_MINUTES * MS_PER_MINUTE);
      const res = await link(tokenA, fx.task.id, EAN_ANALOG, {
        row_id: fx.rows.bread,
      }).expect(HttpStatus.OK);
      expect(LinkAnalogResponseSchema.parse(res.body)).toEqual({
        row_id: fx.rows.bread,
      });
      const lock = await lockOf();
      expect(lock?.expiresAt.getTime()).toBe(
        ctx.clock.now().getTime() + LOCK_TIMEOUT_MINUTES * MS_PER_MINUTE,
      );

      const [binding] = await bindings();
      expect(binding).toMatchObject({
        ean: EAN_ANALOG,
        skuId: skuByRow.get(fx.rows.bread),
        sourceRowId: fx.rows.bread,
        boundBy: fx.operators.a,
      });

      const found = await scan(tokenA, fx.task.id, EAN_ANALOG).expect(
        HttpStatus.OK,
      );
      // строка-источник ещё не сохранена как «Аналог» → поля аналога неизвестны.
      expect(ScanResultSchema.parse(found.body)).toEqual({
        result: 'analog',
        ean: EAN_ANALOG,
        row_id: fx.rows.bread,
        analog: null,
      });
    });

    it('analog carries brand and pack of the source row saved as «Аналог»', async () => {
      await ctx.database.db
        .update(taskRows)
        .set({
          availability: RowAvailability.Analog,
          analogBrand: 'Devzira Gold',
          analogPackQty: 900,
          analogPackUnit: PackUnit.Gram,
        })
        .where(eq(taskRows.id, fx.rows.bread));
      const res = await scan(tokenA, fx.task.id, EAN_ANALOG).expect(
        HttpStatus.OK,
      );
      expect(ScanResultSchema.parse(res.body)).toEqual({
        result: 'analog',
        ean: EAN_ANALOG,
        row_id: fx.rows.bread,
        analog: {
          brand: 'Devzira Gold',
          description: null,
          pack_qty: 900,
          pack_unit: PackUnit.Gram,
        },
      });
    });

    it('the binding belongs to the SKU: another market of the same chain and region finds it', async () => {
      const res = await scan(tokenB, fx.otherTaskId, EAN_ANALOG).expect(
        HttpStatus.OK,
      );
      const body = ScanResultSchema.parse(res.body);
      expect(body.result).toBe('analog');
      const [otherRow] = await ctx.database.db
        .select({ id: taskRows.id })
        .from(taskRows)
        .where(
          and(
            eq(taskRows.taskId, fx.otherTaskId),
            eq(taskRows.skuId, skuByRow.get(fx.rows.bread) ?? ''),
          ),
        );
      expect(body.row_id).toBe(otherRow?.id);
      expect(body.analog).toMatchObject({ brand: 'Devzira Gold' });
    });

    it('a repeat is safe and a new binding of the same key replaces the old one', async () => {
      await link(tokenA, fx.task.id, EAN_ANALOG, {
        row_id: fx.rows.bread,
      }).expect(HttpStatus.OK);
      expect(await bindings()).toHaveLength(1);

      await link(tokenA, fx.task.id, EAN_ANALOG, {
        row_id: fx.rows.salt,
      }).expect(HttpStatus.OK);
      const all = await bindings();
      expect(all).toHaveLength(1);
      expect(all[0]).toMatchObject({
        skuId: skuByRow.get(fx.rows.salt),
        sourceRowId: fx.rows.salt,
      });
      const res = await scan(tokenA, fx.task.id, EAN_ANALOG).expect(
        HttpStatus.OK,
      );
      expect(ScanResultSchema.parse(res.body)).toMatchObject({
        result: 'analog',
        row_id: fx.rows.salt,
        analog: null,
      });
    });

    it('409 after the lock expired; reading still works and the binding is unchanged', async () => {
      ctx.clock.advance((LOCK_TIMEOUT_MINUTES + 1) * MS_PER_MINUTE);
      const res = await link(tokenA, fx.task.id, EAN_ANALOG, {
        row_id: fx.rows.kefir,
      }).expect(HttpStatus.CONFLICT);
      expect(errorOf(res.body).code).toBe(ErrorCode.TASK_NOT_LOCKED_BY_YOU);
      expect((await bindings())[0]?.skuId).toBe(skuByRow.get(fx.rows.salt));
      await scan(tokenA, fx.task.id, EAN_ANALOG).expect(HttpStatus.OK);
    });
  });
});
