import { and, asc, eq, inArray } from 'drizzle-orm';
import {
  BasketComposition,
  BasketVersionStatus,
  SkuSet,
} from '../../common/enums';
import {
  basketItemCommercials,
  basketItems,
  baskets,
  basketSkus,
  basketVersions,
  cities,
  ourStorePrices,
  ourStores,
  skus,
  skuSales,
  skuStorePrices,
  waves,
} from '../../database/schema';
import { GenerationTrigger } from '../waves/generation/wave-generator.service';
import {
  createWavesEngine,
  ENGINE_TEST_TIMEOUT_MS,
  type WavesEngine,
} from '../waves/testing/waves-engine.testing';

const MONDAY_0005 = new Date('2026-12-07T00:05:00+05:00');

describe('basket composition from the SKU directory (PGlite)', () => {
  let engine: WavesEngine;
  let storeIds: string[];

  const activeVersion = async () => {
    const [version] = await engine.database.db
      .select()
      .from(basketVersions)
      .where(
        and(
          eq(basketVersions.basketId, engine.fixture.basketId),
          eq(basketVersions.status, BasketVersionStatus.Active),
        ),
      );
    if (version === undefined) throw new Error('No active version');
    return version;
  };
  const itemsOf = (versionId: string) =>
    engine.database.db
      .select({
        skuId: basketItems.skuId,
        ourPrice: basketItems.ourPrice,
        salesQty: basketItemCommercials.salesQty,
      })
      .from(basketItems)
      .innerJoin(
        basketItemCommercials,
        eq(basketItemCommercials.basketItemId, basketItems.id),
      )
      .where(eq(basketItems.versionId, versionId))
      .orderBy(asc(basketItems.sortOrder));
  const useSet = () =>
    engine.database.db
      .update(baskets)
      .set({ composition: BasketComposition.Set, setCode: SkuSet.Kvi })
      .where(eq(baskets.id, engine.fixture.basketId));
  const refresh = async () => {
    await engine.compositionActions.refresh(engine.fixture.basketId, {
      actorId: engine.fixture.operatorIds.tashkent,
      ip: null,
      userAgent: null,
      requestId: null,
    });
    return activeVersion();
  };
  const generate = () =>
    engine.generator.generate({
      basketId: engine.fixture.basketId,
      window: {
        isoYear: 2026,
        week: 50,
        startDate: { year: 2026, month: 12, day: 7 },
        startsAt: engine.clock.now(),
        endsAt: new Date(engine.clock.now().getTime() + 3 * 86_400_000),
      },
      trigger: GenerationTrigger.Manual,
      actor: null,
    });

  beforeEach(async () => {
    engine = await createWavesEngine(MONDAY_0005);
    const { db } = engine.database;
    const [first, second] = engine.fixture.skuIds;
    if (first === undefined || second === undefined) throw new Error('No SKUs');
    await db
      .update(skus)
      .set({ sets: [SkuSet.Kvi] })
      .where(inArray(skus.id, [first, second]));
    const [city] = await db.select().from(cities).limit(1);
    if (city === undefined) throw new Error('No city');
    const stores = await db
      .insert(ourStores)
      .values(
        ['K001', 'K002', 'K003'].map((code) => ({
          code,
          name: code,
          cityId: city.id,
        })),
      )
      .returning();
    storeIds = stores.map((store) => store.id);
    await db.insert(skuStorePrices).values(
      storeIds.map((ourStoreId, index) => ({
        ourStoreId,
        skuId: first,
        // Два магазина по 5000, один по 4800: «цена Korzinka» — 5000.
        price: index === 2 ? 4800 : 5000,
      })),
    );
    await db.insert(skuSales).values({ skuId: first, salesQty: 120 });
  }, ENGINE_TEST_TIMEOUT_MS);

  afterEach(async () => {
    await engine.database.close();
  });

  it('leaves a basket loaded from a file alone', async () => {
    expect((await refresh()).id).toBe(engine.fixture.versionIds.v2);
  });

  it('builds a version from the set with prices and sales, and only when something changed', async () => {
    const { db } = engine.database;
    const [first, second] = engine.fixture.skuIds;
    await useSet();
    const version = await refresh();
    expect(version.version).toBe(3);
    expect(version.validFrom).toBe('2026-12-07');
    expect(await itemsOf(version.id)).toEqual([
      { skuId: first, ourPrice: 5000, salesQty: 120 },
      { skuId: second, ourPrice: null, salesQty: 0 },
    ]);
    expect(
      await db
        .select()
        .from(ourStorePrices)
        .innerJoin(basketItems, eq(basketItems.id, ourStorePrices.basketItemId))
        .where(eq(basketItems.versionId, version.id)),
    ).toHaveLength(storeIds.length);

    expect((await refresh()).id).toBe(version.id);

    await db
      .update(skuSales)
      .set({ salesQty: 150 })
      .where(eq(skuSales.skuId, first ?? ''));
    expect((await refresh()).version).toBe(4);
  });

  it('rebuilds the version right before a collection; the running one keeps its own', async () => {
    const { db } = engine.database;
    const third = engine.fixture.skuIds[2];
    await useSet();
    const wave = await generate();
    expect(wave.created).toBe(true);
    const [created] = await db
      .select()
      .from(waves)
      .where(eq(waves.id, wave.waveId));
    const firstVersion = await activeVersion();
    expect(created?.basketVersionId).toBe(firstVersion.id);
    expect(await itemsOf(firstVersion.id)).toHaveLength(2);

    await db
      .update(skus)
      .set({ sets: [SkuSet.Kvi, SkuSet.Top] })
      .where(eq(skus.id, third ?? ''));
    engine.clock.advance(60_000);
    const next = await generate();
    expect(next.created).toBe(true);
    const [second] = await db
      .select()
      .from(waves)
      .where(eq(waves.id, next.waveId));
    expect(second?.basketVersionId).not.toBe(firstVersion.id);
    expect(await itemsOf(second?.basketVersionId ?? '')).toHaveLength(3);
    const [running] = await db
      .select()
      .from(waves)
      .where(eq(waves.id, wave.waveId));
    expect(running?.basketVersionId).toBe(firstVersion.id);
  });

  it('keeps the last version when the set is empty and takes a hand-picked list in the chosen order', async () => {
    const { db } = engine.database;
    const [first, second, third] = engine.fixture.skuIds;
    await useSet();
    await db.update(skus).set({ sets: [] });
    expect((await refresh()).id).toBe(engine.fixture.versionIds.v2);

    await db
      .update(baskets)
      .set({ composition: BasketComposition.List, setCode: null })
      .where(eq(baskets.id, engine.fixture.basketId));
    const now = engine.clock.now().getTime();
    await db.insert(basketSkus).values(
      [third, first].map((skuId, index) => ({
        basketId: engine.fixture.basketId,
        skuId: skuId ?? '',
        createdAt: new Date(now + index),
      })),
    );
    await db
      .update(skus)
      .set({ archivedAt: new Date() })
      .where(eq(skus.id, second ?? ''));
    const built = await refresh();
    expect((await itemsOf(built.id)).map((item) => item.skuId)).toEqual([
      third,
      first,
    ]);
    const state = await engine.composition.state(engine.fixture.basketId);
    expect(state.counts).toEqual({ skus: 2, withoutPrice: 1, withoutSales: 1 });
    expect(state.pending).toEqual({
      added: 0,
      removed: 0,
      valuesChanged: false,
    });
  });
});
