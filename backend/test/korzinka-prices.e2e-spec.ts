import { HttpStatus } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';
import { ErrorResponseSchema } from '../src/common/dto/error-response.dto';
import { RowAvailability, RowWarning } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { MS_PER_MINUTE } from '../src/common/time/clock';
import { basketItems, ourStorePrices } from '../src/database/schema';
import { AppRowSchema } from '../src/modules/app-rows/dto/app-row.dto';
import { BasketRegionStoreListSchema } from '../src/modules/baskets/region-stores/region-store.dto';
import { BasketImportSessionSchema } from '../src/modules/basket-versions/dto/basket-import.dto';
import { RegionPricesResultSchema } from '../src/modules/basket-versions/dto/region-prices-import.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import { seedKorzinkaStores } from './fixtures/korzinka-stores';
import {
  type AppRowsFixture,
  CURRENT_WAVE_START,
  seedAppRowsFixture,
} from './fixtures/app-rows-fixture';
import { ADMIN_API } from './utils/admin-client';
import {
  type AppRowsClient,
  appRowsClient,
  insertLock,
  operatorToken,
} from './utils/app-rows-client';
import {
  ADMIN_ORIGIN,
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { uploadFile } from './utils/multipart';
import { xlsxOf } from './utils/xlsx-files';

const KEFIR_CODE = '101010102-00007';
const UNKNOWN_CODE = '999999999-00001';
const ANCHOR_PRICE = 4_000;

describe('Korzinka prices by region (BE-2.17) and card price (BE-4.13), e2e', () => {
  let ctx: DbTestApp;
  let fx: AppRowsFixture;
  let superadmin: string;
  let rows: AppRowsClient;
  let basketId: string;
  let versionId: string;
  let anchorId: string;
  let samarkandStoreId: string;

  const regionStores = (path = '') =>
    `${ADMIN_API}/baskets/${basketId}/region-stores${path}`;

  beforeAll(async () => {
    ctx = await createDbTestApp();
    ctx.clock.set(new Date(CURRENT_WAVE_START.getTime() + 60 * MS_PER_MINUTE));
    fx = await seedAppRowsFixture(ctx);
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
    rows = appRowsClient(ctx.app, await operatorToken(ctx, fx.operators.a));
    await insertLock(ctx, fx.task.id, fx.operators.a);

    ({ basketId, versionId, anchorId, samarkandStoreId } =
      await seedKorzinkaStores(ctx, fx));
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('sets the anchor Korzinka store of the basket in a region; a store of another region is refused', async () => {
    const put = (storeId: string) =>
      request(ctx.app.getHttpServer())
        .put(regionStores(`/${ctx.fixtures.regions.tashkent}`))
        .set(HttpHeader.Cookie, superadmin)
        .set(HttpHeader.Origin, ADMIN_ORIGIN)
        .send({ our_store_id: storeId });
    const list = BasketRegionStoreListSchema.parse(
      (await put(anchorId).expect(HttpStatus.OK)).body,
    );
    expect(
      list.items.map((item) => [item.region_id, item.our_store.code]),
    ).toEqual([[ctx.fixtures.regions.tashkent, 'K215']]);
    const mismatch = await put(samarkandStoreId).expect(
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
    expect(ErrorResponseSchema.parse(mismatch.body).code).toBe(
      ErrorCode.STORE_PAIR_REGION_MISMATCH,
    );
  });

  it('a region file loads the anchor store prices; unknown SKUs are listed as skipped', async () => {
    const content = await xlsxOf([
      [
        'Сап код',
        'Наименование SKU',
        'Розн цена Korzinka',
        'Цена без промо Korzinka',
      ],
      [KEFIR_CODE, 'Кефир', ANCHOR_PRICE, 4_500],
      [UNKNOWN_CODE, 'Нет в корзине', 9_990, null],
    ]);
    const result = RegionPricesResultSchema.parse(
      (
        await uploadFile(
          ctx.app,
          superadmin,
          `/baskets/${basketId}/versions/${versionId}/store-prices/import`,
          { content, name: 'samarkand.xlsx' },
          { our_store_id: anchorId },
        ).expect(HttpStatus.OK)
      ).body,
    );
    expect(result).toMatchObject({
      our_store: { code: 'K215' },
      updated: 1,
      skipped: [{ code: UNKNOWN_CODE, reason: 'not_in_version' }],
    });
    expect(result.columns.mapped.map((column) => column.key)).toEqual([
      'sap_code',
      'our_price',
      'our_regular_price',
    ]);
    expect(result.columns.ignored.map((column) => column.header)).toEqual([
      'Наименование SKU',
    ]);
    const [price] = await ctx.database.db
      .select({
        price: ourStorePrices.price,
        regular: ourStorePrices.regularPrice,
      })
      .from(ourStorePrices)
      .innerJoin(basketItems, eq(basketItems.id, ourStorePrices.basketItemId))
      .where(
        and(
          eq(ourStorePrices.ourStoreId, anchorId),
          eq(basketItems.versionId, versionId),
        ),
      );
    expect(price).toEqual({ price: ANCHOR_PRICE, regular: 4_500 });
  });

  it('a wrong price in the region file rejects the whole file with cell addresses', async () => {
    const content = await xlsxOf([
      ['Сап код', 'Розн цена Korzinka'],
      [KEFIR_CODE, 'дорого'],
    ]);
    const res = await uploadFile(
      ctx.app,
      superadmin,
      `/baskets/${basketId}/versions/${versionId}/store-prices/import`,
      { content, name: 'bad.xlsx' },
      { our_store_id: anchorId },
    ).expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(ErrorResponseSchema.parse(res.body).details).toMatchObject({
      fields: [{ path: 'rows.2.our_price' }],
    });
  });

  it('the operator price is compared with the anchor store; the card price is stored with the promo', async () => {
    const row = AppRowSchema.parse(
      (
        await rows
          .patch(fx.rows.kefir, {
            version: 1,
            availability: RowAvailability.InStock,
            shelf_price: 8_500,
            promo: { card_price: 7_990 },
          })
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(row.warnings).toContain(RowWarning.OurPriceGap);
    expect(row.promo).toMatchObject({ card_price: 7_990 });

    await rows
      .patch(fx.rows.bread, {
        version: 1,
        availability: RowAvailability.InStock,
        shelf_price: 5_000,
        promo: { card_price: 5_500 },
      })
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
  });

  it('a basket file with a «РЦ K215» column loads the store prices into the new version', async () => {
    const codes = [
      '101010102-00005',
      KEFIR_CODE,
      '101020101-00001',
      '101020101-00002',
      '101010102-00009',
    ];
    const content = await xlsxOf([
      [
        'Сап код',
        'Наименование SKU',
        'Розн цена Korzinka',
        'Объём продаж (посл 10дн)',
        'РЦ K215',
      ],
      ...codes.map((code, index) => [
        code,
        `SKU ${String(index)}`,
        10_000,
        100,
        index === 1 ? 9_100 : null,
      ]),
    ]);
    const session = BasketImportSessionSchema.parse(
      (
        await uploadFile(
          ctx.app,
          superadmin,
          `/baskets/${basketId}/versions/imports`,
          { content, name: 'kvi.xlsx' },
          { valid_from: '2026-12-14' },
        ).expect(HttpStatus.CREATED)
      ).body,
    );
    expect(session.store_columns).toEqual([
      expect.objectContaining({ code: 'K215', kind: 'price' }),
    ]);
    await request(ctx.app.getHttpServer())
      .post(
        `${ADMIN_API}/baskets/${basketId}/versions/imports/${session.id}/apply`,
      )
      .set(HttpHeader.Cookie, superadmin)
      .set(HttpHeader.Origin, ADMIN_ORIGIN)
      .expect(HttpStatus.OK);
    const prices = await ctx.database.db
      .select({ price: ourStorePrices.price, versionId: basketItems.versionId })
      .from(ourStorePrices)
      .innerJoin(basketItems, eq(basketItems.id, ourStorePrices.basketItemId))
      .where(eq(ourStorePrices.ourStoreId, anchorId));
    const fresh = prices.filter((price) => price.versionId !== versionId);
    expect(fresh.map((price) => price.price)).toEqual([9_100]);
  });
});
