import { HttpStatus } from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { MarketStatus } from '../src/common/enums';
import {
  basketItemCommercials,
  basketItems,
  piSnapshots,
  tasks,
} from '../src/database/schema';
import {
  MetricPreviewSchema,
  PiRecalculateResultSchema,
  PiReportSchema,
} from '../src/modules/pi/dto/pi.dto';
import { PiSlice } from '../src/modules/pi/domain/pi-calculation';
import { LOGINS } from './fixtures/admin-fixtures';
import { seedAppRowsFixture } from './fixtures/app-rows-fixture';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

const BASE = '/api/v1/admin/pi';
/** Наши цены и продажи первых трёх SKU; цены Makro в W49 (утверждена): 13 000, 8 000, 5 000. */
const OUR = [
  { price: 12_000, qty: 10 },
  { price: 8_000, qty: 20 },
  { price: 5_000, qty: 30 },
];
/** Σ(наша × Q) / Σ(конкурент × Q) = 430 000 / 440 000. */
const EXPECTED_PI = 430_000 / 440_000;
const DIGITS = 6;

describe('Price index on metric formulas (BE-5.07, BE-5.18, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let superadmin: string;
  let approvedWave: string;
  const http = () => request(ctx.app.getHttpServer());
  const report = async (waveId: string, official: boolean) =>
    PiReportSchema.parse(
      (
        await http()
          .get(BASE)
          .query({ wave_id: waveId, official: String(official) })
          .set(HttpHeader.Cookie, superadmin)
          .expect(HttpStatus.OK)
      ).body,
    );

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
    await ctx.close();
  });

  it('official PI of the approved wave uses the pi metric formula', async () => {
    const result = await report(approvedWave, true);
    expect(result.formula_version).toBe(1);
    const chainRegion = result.items.find(
      (item) => item.slice === PiSlice.ChainRegion,
    );
    expect(chainRegion?.pi).toBeCloseTo(EXPECTED_PI, DIGITS);
    expect(chainRegion).toMatchObject({ found: 3, analog: 0 });
    const chain = result.items.find((item) => item.slice === PiSlice.Chain);
    expect(chain).toMatchObject({ region_id: null, found: 3 });
  });

  it('a changed formula applies at once; the snapshot keeps its version', async () => {
    await http()
      .patch('/api/v1/admin/metrics/pi')
      .set(HttpHeader.Cookie, superadmin)
      .send({
        formula:
          'ROUND(SUM(our_price, found) / SUM(competitor_price, found), 2)',
      })
      .expect(HttpStatus.OK);
    const result = await report(approvedWave, true);
    expect(result.formula_version).toBe(2);
    expect(result.items[0]?.pi).toBe(Math.round((25_000 / 26_000) * 100) / 100);

    const saved = PiRecalculateResultSchema.parse(
      (
        await http()
          .post(`${BASE}/recalculate`)
          .set(HttpHeader.Cookie, superadmin)
          .send({ wave_id: approvedWave })
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(saved.snapshots).toBe(2);
    const snapshots = await ctx.database.db
      .select()
      .from(piSnapshots)
      .where(eq(piSnapshots.waveId, approvedWave));
    expect(snapshots.map((row) => row.metricVersion)).toEqual([2, 2]);

    await http()
      .post('/api/v1/admin/metrics/pi/reset')
      .set(HttpHeader.Cookie, superadmin)
      .expect(HttpStatus.OK);
  });

  it('previews an unsaved formula by level on the wave', async () => {
    const preview = MetricPreviewSchema.parse(
      (
        await http()
          .post('/api/v1/admin/metrics/preview')
          .set(HttpHeader.Cookie, superadmin)
          .send({
            wave_id: approvedWave,
            formula: 'MAX(competitor_price, found)',
            level: 'sku',
          })
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(
      preview.items.map((item) => item.value).filter((value) => value !== null),
    ).toEqual([13_000, 8_000, 5_000]);
  });

  it('an unknown wave is 404', async () => {
    await http()
      .get(BASE)
      .query({ wave_id: '019a8d2e-4c10-7f00-8000-0000000000ff' })
      .set(HttpHeader.Cookie, superadmin)
      .expect(HttpStatus.NOT_FOUND);
  });
});
