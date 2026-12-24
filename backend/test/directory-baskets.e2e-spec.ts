import { eq } from 'drizzle-orm';
import { HttpStatus } from '@nestjs/common';
import { z } from 'zod';
import {
  BasketFrequency,
  BasketVersionStatus,
  MarketStatus,
  SkuSource,
  WaveCloseReason,
  WaveStatus,
} from '../src/common/enums';
import {
  basketItems,
  basketSchedules,
  basketStores,
  basketVersions,
  baskets,
  skus,
  tasks,
  waves,
} from '../src/database/schema';
import { LOGINS } from './fixtures/admin-fixtures';
import { adminHttp, itemsOf } from './utils/admin-http';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { type LocationsFixture, seedLocations } from './utils/locations-setup';

interface BasketFixture {
  id: string;
  versionId: string;
  itemIds: string[];
}

/** BE-2.16: цены без записи, волны корзин в карточке маркета, следующие волны списком. */
describe('Basket directory improvements (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let superadmin: string;
  let manager: string;
  let seed: LocationsFixture;
  let kvi: BasketFixture;
  let first: BasketFixture;
  const call = adminHttp(() => ctx);

  beforeAll(async () => {
    ctx = await createDbTestApp();
    superadmin = await loginAs(ctx.app, LOGINS.superadmin);
    manager = await loginAs(ctx.app, LOGINS.manager);
    seed = await seedLocations(call, superadmin, ctx.fixtures.regions);
    kvi = await seedBasket('KVI', 2);
    first = await seedBasket('FIRST_PRICE', 1);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('lists basket items without a price and creates prices for them', async () => {
    const base = `/our-stores/${seed.ourTashkent}/prices`;
    const before = await call('get', `${base}/missing`, manager).expect(
      HttpStatus.OK,
    );
    expect(before.body).toMatchObject({ meta: { total: 3 } });
    const [firstItem] = kvi.itemIds;
    await call('put', base, superadmin, {
      items: [{ basket_item_id: firstItem, price: 11_900 }],
    }).expect(HttpStatus.OK);

    const after = await call('get', `${base}/missing`, manager).expect(
      HttpStatus.OK,
    );
    const ids = itemsOf(after.body, z.object({ basket_item_id: z.string() }));
    expect(ids.map((item) => item.basket_item_id)).not.toContain(firstItem);
    expect(after.body).toMatchObject({ meta: { total: 2 } });

    const filtered = await call(
      'get',
      `${base}/missing?basket_id=${first.id}&q=${encodeURIComponent('товар')}`,
      manager,
    ).expect(HttpStatus.OK);
    expect(filtered.body).toMatchObject({
      items: [{ basket_code: 'FIRST_PRICE' }],
      meta: { total: 1 },
    });
    await call(
      'get',
      `/our-stores/${seed.ourSamarkand}/prices/missing`,
      manager,
    ).expect(HttpStatus.FORBIDDEN);
    await call('delete', `${base}/${firstItem}`, superadmin).expect(
      HttpStatus.NO_CONTENT,
    );
    const restored = await call('get', `${base}/missing`, manager);
    expect(restored.body).toMatchObject({ meta: { total: 3 } });
  });

  it('shows the current wave status of every basket in the store card', async () => {
    await bind(kvi.id, seed.tashkentShop);
    await bind(first.id, seed.tashkentShop);
    const empty = await call(
      'get',
      `/stores/${seed.tashkentShop}`,
      manager,
    ).expect(HttpStatus.OK);
    expect(empty.body).toMatchObject({
      baskets: [
        { code: 'FIRST_PRICE', current_wave: null },
        { code: 'KVI', current_wave: null },
      ],
    });

    const closed = await seedWave(kvi, 49, WaveStatus.Closed, '2026-11-30');
    const active = await seedWave(kvi, 50, WaveStatus.Active, '2026-12-07');
    await ctx.database.db.insert(tasks).values({
      waveId: active,
      storeId: seed.tashkentShop,
      regionId: ctx.fixtures.regions.tashkent,
      status: MarketStatus.InProgress,
    });
    expect(closed).not.toBe(active);

    const card = await call(
      'get',
      `/stores/${seed.tashkentShop}`,
      manager,
    ).expect(HttpStatus.OK);
    expect(card.body).toMatchObject({
      baskets: [
        { code: 'FIRST_PRICE', current_wave: null },
        {
          code: 'KVI',
          current_wave: {
            id: active,
            iso_year: 2026,
            number: 50,
            status: WaveStatus.Active,
            task_status: MarketStatus.InProgress,
          },
        },
      ],
    });
  });

  it('prefers a running wave with the store task over a newer one without it', async () => {
    const storeId = seed.tashkentShop;
    const cardWave = async () => {
      const card = await call('get', `/stores/${storeId}`, manager).expect(
        HttpStatus.OK,
      );
      return z
        .object({
          baskets: z.array(
            z.object({
              code: z.string(),
              current_wave: z
                .object({ id: z.string(), task_status: z.string().nullable() })
                .nullable(),
            }),
          ),
        })
        .parse(card.body)
        .baskets.find((basket) => basket.code === 'KVI')?.current_wave;
    };
    const addTask = (waveId: string, status: MarketStatus) =>
      ctx.database.db.insert(tasks).values({
        waveId,
        storeId,
        regionId: ctx.fixtures.regions.tashkent,
        status,
      });
    // Волна недели 50 с заданием уже есть (предыдущий тест); рядом — более поздняя без задания.
    const running = (await cardWave())?.id;
    const newer = await seedWave(kvi, 50, WaveStatus.Active, '2026-12-09');
    expect(await cardWave()).toEqual({
      id: running,
      task_status: MarketStatus.InProgress,
    });
    // Задание в более поздней идущей волне — показывается она.
    await addTask(newer, MarketStatus.Collected);
    expect(await cardWave()).toEqual({
      id: newer,
      task_status: MarketStatus.Collected,
    });
    // Идущих волн с заданием нет — последняя по старту, даже без задания.
    await ctx.database.db
      .update(waves)
      .set({
        status: WaveStatus.Closed,
        closedAt: new Date(),
        closeReason: WaveCloseReason.Deadline,
      })
      .where(eq(waves.basketId, kvi.id));
    const last = await seedWave(kvi, 51, WaveStatus.Closed, '2026-12-14');
    expect(await cardWave()).toEqual({ id: last, task_status: null });
  });

  it('returns next waves of several baskets in one request', async () => {
    const all = await call('get', '/waves/next', manager).expect(HttpStatus.OK);
    const items = itemsOf(
      all.body,
      z.object({
        basket_id: z.string(),
        blockers: z.array(z.string()),
        start_date: z.string().nullable(),
      }),
    );
    expect(items.map((item) => item.basket_id)).toEqual([first.id, kvi.id]);
    const byCode = new Map(items.map((item) => [item.basket_id, item]));
    // Маркет привязан, но его сети нет в конкурентах корзины — собирать нечего.
    expect(byCode.get(kvi.id)?.blockers).toEqual(['nothing_to_collect']);
    expect(byCode.get(kvi.id)?.start_date ?? '').toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(byCode.get(first.id)?.blockers).toEqual([
      'schedule_missing',
      'nothing_to_collect',
    ]);

    const one = await call(
      'get',
      `/waves/next?basket_ids=${kvi.id}`,
      manager,
    ).expect(HttpStatus.OK);
    const single = await call(
      'get',
      `/baskets/${kvi.id}/next-wave`,
      manager,
    ).expect(HttpStatus.OK);
    expect(one.body).toEqual({ items: [single.body] });
    await call('get', '/waves/next?basket_ids=nope', manager).expect(
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
  });

  async function seedBasket(
    code: string,
    itemsCount: number,
  ): Promise<BasketFixture> {
    const { db } = ctx.database;
    const [basket] = await db
      .insert(baskets)
      .values({ code, name: code })
      .returning({ id: baskets.id });
    const basketId = basket?.id ?? '';
    const [version] = await db
      .insert(basketVersions)
      .values({
        basketId,
        version: 1,
        status: BasketVersionStatus.Active,
        activatedAt: new Date(),
      })
      .returning({ id: basketVersions.id });
    const versionId = version?.id ?? '';
    const created = await db
      .insert(skus)
      .values(
        Array.from({ length: itemsCount }, (_, index) => ({
          code: `${code}-${String(index)}`,
          source: SkuSource.Xlsx,
          name: `Товар ${code} ${String(index)}`,
        })),
      )
      .returning({ id: skus.id });
    const items = await db
      .insert(basketItems)
      .values(
        created.map((sku, index) => ({
          versionId,
          skuId: sku.id,
          sortOrder: index,
        })),
      )
      .returning({ id: basketItems.id });
    if (code === 'KVI') {
      await db.insert(basketSchedules).values({
        basketId,
        frequency: BasketFrequency.Week,
        startWeekday: 1,
        collectionDays: 3,
      });
    }
    return { id: basketId, versionId, itemIds: items.map((item) => item.id) };
  }

  async function bind(basketId: string, storeId: string): Promise<void> {
    await ctx.database.db.insert(basketStores).values({ basketId, storeId });
  }

  async function seedWave(
    basket: BasketFixture,
    number: number,
    status: WaveStatus,
    startDate: string,
  ): Promise<string> {
    const startsAt = new Date(`${startDate}T00:00:00Z`);
    const [row] = await ctx.database.db
      .insert(waves)
      .values({
        basketId: basket.id,
        basketVersionId: basket.versionId,
        isoYear: 2026,
        number,
        startsAt,
        endsAt: new Date(startsAt.getTime() + 3 * 24 * 3600 * 1000),
        weightsFrozenAt: startsAt,
        status,
        ...(status === WaveStatus.Closed
          ? { closedAt: new Date(), closeReason: WaveCloseReason.Deadline }
          : {}),
      })
      .returning({ id: waves.id });
    return row?.id ?? '';
  }
});
