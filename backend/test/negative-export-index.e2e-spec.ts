import { HttpStatus } from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { ErrorResponseSchema } from '../src/common/dto/error-response.dto';
import { ExportStatus, MarketStatus } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import {
  basketItemCommercials,
  basketItems,
  tasks,
} from '../src/database/schema';
import { ExportJobSchema } from '../src/modules/exports/dto/export.dto';
import { ExportBuilder } from '../src/modules/exports/export-builder.service';
import { ExportProcessor } from '../src/modules/exports/export.processor';
import { PiSlice } from '../src/modules/pi/domain/pi-calculation';
import { PiReportSchema } from '../src/modules/pi/dto/pi.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import { seedAppRowsFixture } from './fixtures/app-rows-fixture';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

const EXPORTS = '/api/v1/admin/exports';
const PI = '/api/v1/admin/pi';
const BUILD_FAILURE = 'storage is unavailable';
/** Корзина фикстуры — 5 SKU; в утверждённой волне W49 найдены (внесены) первые три. */
const BASKET_SIZE = 5;
const FOUND_IN_W49 = 3;
/** Наши цены и продажи по порядку корзины; цены Makro в W49: 13 000, 8 000, 5 000. */
const OUR = [
  { price: 12_000, qty: 10 },
  { price: 8_000, qty: 20 },
  { price: 5_000, qty: 30 },
];
/** PI только по найденным: Σ(наша × Q) / Σ(конкурент × Q) = 430 000 / 440 000. */
const PI_OVER_FOUND = 430_000 / 440_000;
const DIGITS = 6;

/**
 * ТЗ §11, админка и индекс: «Экспорт упал» (статус «Ошибка», «Повторить» ставит снова в очередь),
 * «Найдена только часть корзины» (PI по найденным SKU, рядом «найдено N из M», порога нет).
 */
describe('Negative scenarios: failed export and a partial basket in PI (§11, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let superadmin: string;
  let approvedWave: string;
  const http = () => request(ctx.app.getHttpServer());
  const exportJob = async (id: string) =>
    ExportJobSchema.parse(
      (
        await http()
          .get(`${EXPORTS}/${id}`)
          .set(HttpHeader.Cookie, superadmin)
          .expect(HttpStatus.OK)
      ).body,
    );
  const retry = (id: string) =>
    http().post(`${EXPORTS}/${id}/retry`).set(HttpHeader.Cookie, superadmin);

  beforeAll(async () => {
    ctx = await createDbTestApp();
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
    await seedAppRowsFixture(ctx);
    const { db } = ctx.database;
    const items = await db
      .select({ id: basketItems.id })
      .from(basketItems)
      .orderBy(asc(basketItems.sortOrder));
    for (const [index, item] of items.entries()) {
      const our = OUR[index];
      await db
        .update(basketItems)
        .set({ ourPrice: our?.price ?? 1_000 })
        .where(eq(basketItems.id, item.id));
      await db
        .insert(basketItemCommercials)
        .values({ basketItemId: item.id, salesQty: our?.qty ?? 1 });
    }
    const [approved] = await db
      .select({ waveId: tasks.waveId })
      .from(tasks)
      .where(eq(tasks.status, MarketStatus.Approved));
    approvedWave = approved?.waveId ?? '';
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    jest.restoreAllMocks();
    await ctx.close();
  });

  it('a failed export gets the error status and can be retried', async () => {
    jest
      .spyOn(ctx.app.get(ExportBuilder), 'build')
      .mockRejectedValueOnce(new Error(BUILD_FAILURE));
    const created = ExportJobSchema.parse(
      (
        await http()
          .post(EXPORTS)
          .set(HttpHeader.Cookie, superadmin)
          .send({ wave_id: approvedWave })
          .expect(HttpStatus.ACCEPTED)
      ).body,
    );
    await ctx.app.get(ExportProcessor).drain();
    expect(await exportJob(created.id)).toMatchObject({
      status: ExportStatus.Failed,
      error_message: BUILD_FAILURE,
      file_name: null,
    });

    const queued = ExportJobSchema.parse(
      (await retry(created.id).expect(HttpStatus.ACCEPTED)).body,
    );
    expect(queued).toMatchObject({
      status: ExportStatus.Queued,
      error_message: null,
    });
    await ctx.app.get(ExportProcessor).drain();
    expect((await exportJob(created.id)).status).toBe(ExportStatus.Completed);

    const again = await retry(created.id).expect(HttpStatus.CONFLICT);
    expect(ErrorResponseSchema.parse(again.body)).toMatchObject({
      code: ErrorCode.CONFLICT,
      details: { reason: 'not_failed' },
    });
  });

  it('only part of the basket found: PI over found SKUs with «found N of M», no threshold', async () => {
    const report = PiReportSchema.parse(
      (
        await http()
          .get(PI)
          .query({ wave_id: approvedWave, official: 'true' })
          .set(HttpHeader.Cookie, superadmin)
          .expect(HttpStatus.OK)
      ).body,
    );
    const chainRegion = report.items.find(
      (item) => item.slice === PiSlice.ChainRegion,
    );
    expect(chainRegion).toMatchObject({
      found: FOUND_IN_W49,
      total: BASKET_SIZE,
    });
    expect(chainRegion?.pi).toBeCloseTo(PI_OVER_FOUND, DIGITS);
  });
});
