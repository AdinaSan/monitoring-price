import { HttpStatus } from '@nestjs/common';
import { ErrorResponseSchema } from '../src/common/dto/error-response.dto';
import { PackUnit, PromoIndexRule, RowAvailability } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { MS_PER_MINUTE } from '../src/common/time/clock';
import { promoTypes } from '../src/database/schema';
import { AppPromoTypeListSchema } from '../src/modules/app-rows/dto/app-promo-type.dto';
import { AppRowSchema } from '../src/modules/app-rows/dto/app-row.dto';
import { TaskRowsResponseSchema } from '../src/modules/app-rows/dto/task-rows.dto';
import {
  type AppRowsFixture,
  CURRENT_WAVE_START,
  seedAppRowsFixture,
} from './fixtures/app-rows-fixture';
import {
  APP_API,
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
import request from 'supertest';
import { HttpHeader } from '../src/common/constants/http-headers.constants';

const errorOf = (body: unknown) => ErrorResponseSchema.parse(body);

describe('Mini App rows: analog, bazaar, promo (S4, e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let fx: AppRowsFixture;
  let a: AppRowsClient;
  let token: string;
  let visiblePromo: string;
  let hiddenPromo: string;

  beforeAll(async () => {
    ctx = await createDbTestApp();
    ctx.clock.set(new Date(CURRENT_WAVE_START.getTime() + 60 * MS_PER_MINUTE));
    fx = await seedAppRowsFixture(ctx);
    token = await operatorToken(ctx, fx.operators.a);
    a = appRowsClient(ctx.app, token);
    await insertLock(ctx, fx.task.id, fx.operators.a);
    const [visible, hidden] = await ctx.database.db
      .insert(promoTypes)
      .values([
        {
          code: 'one_plus_one',
          nameRu: '1+1',
          nameUz: '1+1',
          nameEn: '1+1',
          indexRule: PromoIndexRule.Count,
          paidQty: 1,
          freeQty: 1,
          sortOrder: 1,
        },
        {
          code: 'hidden',
          nameRu: 'Скрытый',
          nameUz: 'Yashirin',
          nameEn: 'Hidden',
          indexRule: PromoIndexRule.Exclude,
          isVisible: false,
          sortOrder: 2,
        },
      ])
      .returning();
    visiblePromo = visible?.id ?? '';
    hiddenPromo = hidden?.id ?? '';
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  const versionOf = async (rowId: string) => {
    const list = TaskRowsResponseSchema.parse(
      (await a.list(fx.task.id).expect(HttpStatus.OK)).body,
    );
    return list.rows.find((row) => row.id === rowId)?.version ?? 0;
  };

  it('analog 900 ml for 29 900 → 33 222.22 per our 1 l', async () => {
    const row = AppRowSchema.parse(
      (
        await a
          .patch(fx.rows.milk, {
            version: await versionOf(fx.rows.milk),
            availability: RowAvailability.Analog,
            shelf_price: 29_900,
            analog: {
              brand: 'Lactel',
              pack_qty: 900,
              pack_unit: PackUnit.Milliliter,
            },
          })
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(row.price_per_our_pack).toBe(33_222.22);
    expect(row.analog).toMatchObject({ brand: 'Lactel', pack_qty: 900 });
  });

  it('analog without details → 422', async () => {
    const res = await a
      .patch(fx.rows.kefir, {
        version: await versionOf(fx.rows.kefir),
        availability: RowAvailability.Analog,
        shelf_price: 8_000,
      })
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(errorOf(res.body).code).toBe(ErrorCode.VALIDATION_FAILED);
  });

  it('a price range outside a bazaar → 422', async () => {
    const res = await a
      .patch(fx.rows.kefir, {
        version: await versionOf(fx.rows.kefir),
        availability: RowAvailability.InStock,
        bazaar: { min_price: 7_000, max_price: 9_000 },
      })
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(JSON.stringify(errorOf(res.body).details)).toContain('bazaar');
  });

  it('promo: a visible mechanic is accepted, a hidden one → 422', async () => {
    const row = AppRowSchema.parse(
      (
        await a
          .patch(fx.rows.bread, {
            version: await versionOf(fx.rows.bread),
            availability: RowAvailability.InStock,
            shelf_price: 5_000,
            promo: { type_id: visiblePromo, until: '2027-01-20' },
          })
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(row.is_promo).toBe(true);
    expect(row.promo).toMatchObject({
      type_id: visiblePromo,
      until: '2027-01-20',
    });
    await a
      .patch(fx.rows.bread, {
        version: row.version,
        availability: RowAvailability.InStock,
        shelf_price: 5_000,
        promo: { type_id: hiddenPromo },
      })
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
  });

  it('GET /app/promo-types lists only visible mechanics', async () => {
    const list = AppPromoTypeListSchema.parse(
      (
        await request(ctx.app.getHttpServer())
          .get(`${APP_API}/promo-types`)
          .set(HttpHeader.Authorization, `Bearer ${token}`)
          .expect(HttpStatus.OK)
      ).body,
    );
    expect(list.items.map((item) => item.code)).toEqual(['one_plus_one']);
  });
});
