import { HttpStatus } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { BasketFrequency, ChainKind } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { auditLog, chains, cities, stores } from '../src/database/schema';
import {
  BasketCompetitorListSchema,
  BasketStorePageSchema,
  BasketStoresChangeSchema,
} from '../src/modules/baskets/dto/basket-links.dto';
import {
  BasketPageSchema,
  BasketSchema,
} from '../src/modules/baskets/dto/basket.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import { type AdminClient, adminClient } from './utils/admin-client';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { errorOf } from './utils/operator-access';

describe('Admin baskets: CRUD, schedule, competitors, stores (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let superadmin: AdminClient;
  let manager: AdminClient;
  let basketId: string;
  const chainIds: { makro: string; havas: string } = { makro: '', havas: '' };
  const storeIds: string[] = [];

  beforeAll(async () => {
    ctx = await createDbTestApp();
    superadmin = adminClient(
      ctx.app,
      await loginAs(ctx.app, LOGINS.superadmin),
    );
    manager = adminClient(ctx.app, await loginAs(ctx.app, LOGINS.manager));
    const { db } = ctx.database;
    const [city] = await db
      .insert(cities)
      .values({ regionId: ctx.fixtures.regions.tashkent, nameRu: 'Ташкент' })
      .returning();
    const [makro, havas] = await db
      .insert(chains)
      .values([
        { name: 'Makro', kind: ChainKind.Chain },
        { name: 'Havas', kind: ChainKind.Chain },
      ])
      .returning();
    chainIds.makro = makro?.id ?? '';
    chainIds.havas = havas?.id ?? '';
    const rows = await db
      .insert(stores)
      .values([
        { chainId: chainIds.makro, cityId: city?.id ?? '', name: 'Makro 1' },
        { chainId: chainIds.makro, cityId: city?.id ?? '', name: 'Makro 2' },
        { chainId: chainIds.havas, cityId: city?.id ?? '', name: 'Havas 1' },
      ])
      .returning();
    storeIds.push(...rows.map((row) => row.id));
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('superadmin creates a basket; the code is unique; managers can read but not create', async () => {
    const created = await superadmin.post('/baskets', {
      code: 'SKVI',
      name: 'SKVI',
      owner_id: ctx.fixtures.users.manager,
    });
    expect(created.status).toBe(HttpStatus.CREATED);
    const basket = BasketSchema.parse(created.body);
    basketId = basket.id;
    expect(basket).toMatchObject({
      schedule: null,
      active_version: null,
      competitors_count: 0,
    });
    expect(basket.owner?.id).toBe(ctx.fixtures.users.manager);

    const duplicate = await superadmin.post('/baskets', {
      code: 'SKVI',
      name: 'Other',
    });
    expect(duplicate.status).toBe(HttpStatus.CONFLICT);
    expect(errorOf(duplicate.body).code).toBe(ErrorCode.BASKET_CODE_TAKEN);

    const list = await manager.get('/baskets');
    expect(BasketPageSchema.parse(list.body).items.map((b) => b.code)).toEqual([
      'SKVI',
    ]);
    expect(
      (await manager.post('/baskets', { code: 'X', name: 'X' })).status,
    ).toBe(HttpStatus.FORBIDDEN);
  });

  it('puts a schedule with the collection-days default of the frequency', async () => {
    const weekly = await superadmin.put(`/baskets/${basketId}/schedule`, {
      frequency: BasketFrequency.Week,
      start_weekday: 1,
    });
    expect(weekly.status).toBe(HttpStatus.OK);
    expect(BasketSchema.parse(weekly.body).schedule).toMatchObject({
      frequency: BasketFrequency.Week,
      collection_days: 3,
      collection_days_default: 3,
      is_active: true,
    });
    const monthly = await superadmin.put(`/baskets/${basketId}/schedule`, {
      frequency: BasketFrequency.Month,
      start_weekday: 3,
      collection_days: 10,
    });
    expect(BasketSchema.parse(monthly.body).schedule).toMatchObject({
      collection_days: 10,
      collection_days_default: 7,
    });
    const invalid = await superadmin.put(`/baskets/${basketId}/schedule`, {
      frequency: BasketFrequency.Week,
      start_weekday: 8,
    });
    expect(invalid.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
  });

  it('adds competitors and binds stores by chain, by ids and unbinds them', async () => {
    const added = await superadmin.post(`/baskets/${basketId}/competitors`, {
      chain_id: chainIds.makro,
    });
    expect(BasketCompetitorListSchema.parse(added.body).items).toEqual([
      expect.objectContaining({
        chain_id: chainIds.makro,
        archived: false,
        stores_bound: 0,
      }),
    ]);
    expect(
      (
        await superadmin.post(`/baskets/${basketId}/competitors`, {
          chain_id: chainIds.makro,
        })
      ).status,
    ).toBe(HttpStatus.OK);

    const byChain = await superadmin.post(`/baskets/${basketId}/stores`, {
      chain_id: chainIds.makro,
    });
    expect(BasketStoresChangeSchema.parse(byChain.body)).toEqual({
      affected: 2,
      stores_count: 2,
    });
    const byIds = await superadmin.post(`/baskets/${basketId}/stores`, {
      store_ids: storeIds,
    });
    expect(BasketStoresChangeSchema.parse(byIds.body)).toEqual({
      affected: 1,
      stores_count: 3,
    });

    const page = BasketStorePageSchema.parse(
      (
        await superadmin.get(
          `/baskets/${basketId}/stores?chain_id=${chainIds.havas}`,
        )
      ).body,
    );
    expect(page.items).toHaveLength(1);
    expect(page.items[0]).toMatchObject({
      name: 'Havas 1',
      chain: { is_competitor: false },
      region: { id: ctx.fixtures.regions.tashkent },
    });

    // Havas привязан, но не конкурент: в волну не попадёт, корзина об этом говорит.
    const partial = BasketSchema.parse(
      (await superadmin.get(`/baskets/${basketId}`)).body,
    );
    expect(partial).toMatchObject({
      stores_count: 3,
      collectable_stores_count: 2,
      uncollected_chains: [{ id: chainIds.havas, stores_count: 1 }],
    });

    const unknown = await superadmin.post(`/baskets/${basketId}/stores`, {
      store_ids: [ctx.fixtures.users.manager],
    });
    expect(unknown.status).toBe(HttpStatus.NOT_FOUND);
    const empty = await superadmin.post(`/baskets/${basketId}/stores`, {});
    expect(empty.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY);

    const unbound = await superadmin.post(
      `/baskets/${basketId}/stores/unbind`,
      {
        region_id: ctx.fixtures.regions.tashkent,
        chain_id: chainIds.havas,
      },
    );
    expect(BasketStoresChangeSchema.parse(unbound.body)).toEqual({
      affected: 1,
      stores_count: 2,
    });

    const removed = await superadmin.delete(
      `/baskets/${basketId}/competitors/${chainIds.makro}`,
    );
    expect(removed.status).toBe(HttpStatus.NO_CONTENT);
    const basket = BasketSchema.parse(
      (await superadmin.get(`/baskets/${basketId}`)).body,
    );
    expect(basket).toMatchObject({
      competitors_count: 0,
      stores_count: 2,
      collectable_stores_count: 0,
      uncollected_chains: [{ id: chainIds.makro, stores_count: 2 }],
    });
  });

  it('archives and restores; an archived basket is read-only', async () => {
    const archived = await superadmin.post(`/baskets/${basketId}/archive`);
    expect(BasketSchema.parse(archived.body).archived_at).not.toBeNull();
    const patch = await superadmin.patch(`/baskets/${basketId}`, {
      name: 'New',
    });
    expect(errorOf(patch.body).code).toBe(ErrorCode.BASKET_ARCHIVED);
    const archivedList = BasketPageSchema.parse(
      (await superadmin.get('/baskets?archive=archived')).body,
    );
    expect(archivedList.meta.total).toBe(1);
    await superadmin.post(`/baskets/${basketId}/restore`);
    const renamed = await superadmin.patch(`/baskets/${basketId}`, {
      name: 'SKVI 2',
      description: null,
    });
    expect(BasketSchema.parse(renamed.body)).toMatchObject({
      name: 'SKVI 2',
      archived_at: null,
    });

    const audit = await ctx.database.db
      .select({ action: auditLog.action })
      .from(auditLog)
      .where(
        and(eq(auditLog.entity, 'baskets'), eq(auditLog.entityId, basketId)),
      );
    expect(audit.map((row) => row.action)).toEqual(
      expect.arrayContaining([
        'create',
        'link',
        'unlink',
        'archive',
        'restore',
        'update',
      ]),
    );
  });
});
