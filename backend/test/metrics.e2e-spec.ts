import { HttpStatus } from '@nestjs/common';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { STANDARD_METRICS } from '../src/modules/metrics/defaults/standard-metrics';
import {
  FormulaCatalogSchema,
  FormulaCheckSchema,
} from '../src/modules/metrics/dto/formula-check.dto';
import {
  MetricListSchema,
  MetricSchema,
} from '../src/modules/metrics/dto/metric.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

const BASE = '/api/v1/admin/metrics';
const PI_FORMULA =
  'SUM(our_price * sales_qty, found) / SUM(competitor_price * sales_qty, found)';
const PROMO_PI = {
  code: 'pi_promo',
  name: { ru: 'PI по акциям', uz: 'Aksiyalar boʻyicha PI', en: 'Promo PI' },
  formula:
    'SUM(our_price * sales_qty, AND(found, is_promo)) / SUM(competitor_price * sales_qty, AND(found, is_promo))',
  format: 'number',
  decimals: 2,
  level: 'competitor',
};

describe('Metrics catalog (BE-5.17, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let superadmin: string;
  let manager: string;
  const http = () => request(ctx.app.getHttpServer());
  const as = (cookie: string) => ({
    get: (path: string) => http().get(path).set(HttpHeader.Cookie, cookie),
    post: (path: string, body?: object) =>
      http()
        .post(path)
        .set(HttpHeader.Cookie, cookie)
        .send(body ?? {}),
    patch: (path: string, body: object) =>
      http().patch(path).set(HttpHeader.Cookie, cookie).send(body),
    delete: (path: string) =>
      http().delete(path).set(HttpHeader.Cookie, cookie),
  });
  const list = async () =>
    MetricListSchema.parse(
      (await as(superadmin).get(BASE).expect(HttpStatus.OK)).body,
    ).items;

  beforeAll(async () => {
    ctx = await createDbTestApp();
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
    manager = await loginAs(ctx.app, LOGINS.manager);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('lists the standard metrics in order with their default formulas', async () => {
    const items = await list();
    expect(items.map((item) => item.code)).toEqual(
      STANDARD_METRICS.map((metric) => metric.code),
    );
    expect(items[0]).toMatchObject({
      code: 'pi',
      formula: PI_FORMULA,
      default_formula: PI_FORMULA,
      is_standard: true,
      is_customized: false,
      version: 1,
      updated_at: null,
    });
  });

  it('is only for settings.manage', async () => {
    await as(manager).get(BASE).expect(HttpStatus.FORBIDDEN);
  });

  it('gives the editor catalog and checks formulas without saving', async () => {
    const catalog = FormulaCatalogSchema.parse(
      (await as(superadmin).get(`${BASE}/catalog`).expect(HttpStatus.OK)).body,
    );
    expect(catalog.fields.map((field) => field.name)).toContain('our_price');
    expect(catalog.functions.map((fn) => fn.name)).toContain('MEDIAN');

    const ok = FormulaCheckSchema.parse(
      (
        await as(superadmin)
          .post(`${BASE}/check`, { formula: PI_FORMULA })
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(ok).toMatchObject({ valid: true, issue: null });
    expect(ok.excel).toContain('IFERROR(');

    const bad = FormulaCheckSchema.parse(
      (
        await as(superadmin)
          .post(`${BASE}/check`, { formula: 'SUM(price)' })
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(bad).toEqual({
      valid: false,
      issue: { issue: 'unknown_name', position: 4, token: 'price' },
      fields: [],
      excel: null,
    });
  });

  it('creates a custom metric; codes stay unique', async () => {
    const created = MetricSchema.parse(
      (await as(superadmin).post(BASE, PROMO_PI).expect(HttpStatus.CREATED))
        .body,
    );
    expect(created).toMatchObject({
      code: 'pi_promo',
      is_standard: false,
      default_formula: null,
      version: 1,
    });
    for (const code of ['pi_promo', 'coverage']) {
      const res = await as(superadmin)
        .post(BASE, { ...PROMO_PI, code })
        .expect(HttpStatus.CONFLICT);
      expect(res.body).toMatchObject({ code: ErrorCode.METRIC_CODE_TAKEN });
    }
  });

  it('rejects a broken formula with the reason and position', async () => {
    const res = await as(superadmin)
      .post(BASE, { ...PROMO_PI, code: 'broken', formula: 'our_price * 2' })
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(res.body).toMatchObject({
      code: ErrorCode.METRIC_FORMULA_INVALID,
      details: {
        issue: 'field_outside_aggregate',
        position: 0,
        token: 'our_price',
      },
    });
  });

  it('edits a standard metric: new version, then reset to the spec', async () => {
    const formula = 'ROUND(' + PI_FORMULA + ', 4)';
    const edited = MetricSchema.parse(
      (
        await as(superadmin)
          .patch(`${BASE}/pi`, { formula, decimals: 3 })
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(edited).toMatchObject({
      formula,
      decimals: 3,
      is_customized: true,
      version: 2,
    });

    const sameAgain = MetricSchema.parse(
      (
        await as(superadmin)
          .patch(`${BASE}/pi`, { formula })
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(sameAgain.version).toBe(2);

    await as(superadmin)
      .patch(`${BASE}/pi`, { level: 'sku' })
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);

    const reset = MetricSchema.parse(
      (await as(superadmin).post(`${BASE}/pi/reset`).expect(HttpStatus.OK))
        .body,
    );
    expect(reset).toMatchObject({
      formula: PI_FORMULA,
      decimals: 2,
      is_customized: false,
      version: 3,
    });
  });

  it('a custom metric changes level, cannot be reset, and is deleted to the archive', async () => {
    await as(superadmin)
      .patch(`${BASE}/pi_promo`, { level: 'basket' })
      .expect(HttpStatus.OK);
    await as(superadmin)
      .post(`${BASE}/pi_promo/reset`)
      .expect(HttpStatus.CONFLICT);
    await as(superadmin)
      .delete(`${BASE}/pi_promo`)
      .expect(HttpStatus.NO_CONTENT);
    expect((await list()).map((item) => item.code)).not.toContain('pi_promo');
    await as(superadmin)
      .delete(`${BASE}/pi_promo`)
      .expect(HttpStatus.NOT_FOUND);
    await as(superadmin).post(BASE, PROMO_PI).expect(HttpStatus.CONFLICT);
    await as(superadmin).delete(`${BASE}/pi`).expect(HttpStatus.CONFLICT);
  });
});
