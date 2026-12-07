import { randomUUID } from 'node:crypto';
import { HttpStatus } from '@nestjs/common';
import request from 'supertest';
import { RowStatus } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { PhotoCollageSchema } from '../src/modules/photo-feed/dto/photo-collage.dto';
import { PhotoFeedPageSchema } from '../src/modules/photo-feed/dto/photo-feed.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  type DashboardFixture,
  seedDashboardFixture,
} from './fixtures/dashboard-fixture';
import { ADMIN_API, adminClient } from './utils/admin-client';
import { errorOf } from './utils/admin-http';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';

describe('Photo feed and collage (BE-5.12, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let fx: DashboardFixture;
  let superadmin: ReturnType<typeof adminClient>;
  let approver: ReturnType<typeof adminClient>;
  let milkSkuId: string;

  beforeAll(async () => {
    ctx = await createDbTestApp();
    fx = await seedDashboardFixture(ctx);
    superadmin = adminClient(
      ctx.app,
      await loginAs(ctx.app, LOGINS.superadmin),
    );
    approver = adminClient(ctx.app, await loginAs(ctx.app, LOGINS.approver));
    const page = PhotoFeedPageSchema.parse(
      (await superadmin.get('/photos').expect(HttpStatus.OK)).body,
    );
    milkSkuId = page.items[0]?.rows[0]?.sku.id ?? '';
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('requires a session', async () => {
    await request(ctx.app.getHttpServer())
      .get(`${ADMIN_API}/photos`)
      .expect(HttpStatus.UNAUTHORIZED);
  });

  it('lists photos newest first with store, wave, operator, rows and signed links', async () => {
    const page = PhotoFeedPageSchema.parse(
      (await superadmin.get('/photos?page_size=10').expect(HttpStatus.OK)).body,
    );
    expect(page.meta).toMatchObject({ total: 2, total_pages: 1 });
    expect(page.items.map((item) => item.id)).toEqual([
      fx.photos.milkSamarkand,
      fx.photos.milkTashkent,
    ]);
    const [, tashkent] = page.items;
    expect(tashkent).toMatchObject({
      task_id: fx.task.id,
      region_id: ctx.fixtures.regions.tashkent,
      store: { name: 'Makro Чиланзар', chain_name: 'Makro' },
      basket: { code: 'KVI' },
      wave: { iso_year: 2026, number: 51 },
      operator: { id: fx.operators.a, full_name: 'Шахзод Рахимов' },
      taken_at: '2026-12-14T06:01:00.000Z',
      rows: [
        {
          row_id: fx.rows.milk,
          status: RowStatus.Entered,
          shelf_price: 14_000,
          is_promo: false,
        },
      ],
    });
    expect(tashkent?.thumb_url).toContain(
      `/files/photos/${fx.photos.milkTashkent}/thumb?exp=`,
    );
  });

  it('filters by SKU, store, wave and operator; an approver sees own regions only', async () => {
    const total = async (client: typeof superadmin, query: string) =>
      PhotoFeedPageSchema.parse(
        (await client.get(`/photos?${query}`).expect(HttpStatus.OK)).body,
      ).meta.total;
    expect(await total(superadmin, `sku_id=${milkSkuId}`)).toBe(2);
    expect(await total(superadmin, `sku_id=${randomUUID()}`)).toBe(0);
    expect(await total(superadmin, `operator_id=${fx.operators.b}`)).toBe(1);
    expect(await total(superadmin, `wave_id=${fx.task.waveId}`)).toBe(2);
    expect(
      await total(superadmin, `region_id=${ctx.fixtures.regions.samarkand}`),
    ).toBe(1);
    expect(await total(approver, '')).toBe(1);
    const foreign = await approver
      .get(`/photos?region_id=${ctx.fixtures.regions.samarkand}`)
      .expect(HttpStatus.FORBIDDEN);
    expect(errorOf(foreign.body).code).toBe(ErrorCode.FORBIDDEN);
    await superadmin
      .get('/photos?store_id=nope')
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
  });

  it('builds the SKU collage grouped by store with metric stats', async () => {
    const collage = PhotoCollageSchema.parse(
      (
        await superadmin
          .get(`/photos/collage?sku_id=${milkSkuId}&wave_id=${fx.task.waveId}`)
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(collage).toMatchObject({
      sku: { id: milkSkuId },
      wave: { id: fx.task.waveId, number: 51, basket: { code: 'KVI' } },
      photos: 2,
      stores: 2,
      regions: 2,
      min_price: { code: 'min_price', value: 14_000 },
      max_price: { code: 'max_price', value: 15_000 },
      median_price: { code: 'market_median', value: null },
    });
    expect(collage.items.map((item) => item.store.name)).toEqual([
      'Makro Самарканд',
      'Makro Чиланзар',
    ]);
    expect(collage.items[1]).toMatchObject({
      task_id: fx.task.id,
      row: {
        row_id: fx.rows.milk,
        shelf_price: 14_000,
        competitor_price: 14_000,
        deviation_from_median_percent: null,
      },
      photos: [{ id: fx.photos.milkTashkent }],
    });
    const own = PhotoCollageSchema.parse(
      (
        await approver
          .get(`/photos/collage?sku_id=${milkSkuId}&wave_id=${fx.task.waveId}`)
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(own).toMatchObject({ photos: 1, stores: 1, regions: 1 });
  });

  it('answers 404 for an unknown SKU or wave and 422 without required filters', async () => {
    await superadmin
      .get(`/photos/collage?sku_id=${randomUUID()}&wave_id=${fx.task.waveId}`)
      .expect(HttpStatus.NOT_FOUND);
    await superadmin
      .get(`/photos/collage?sku_id=${milkSkuId}&wave_id=${randomUUID()}`)
      .expect(HttpStatus.NOT_FOUND);
    await superadmin
      .get(`/photos/collage?sku_id=${milkSkuId}`)
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
  });
});
