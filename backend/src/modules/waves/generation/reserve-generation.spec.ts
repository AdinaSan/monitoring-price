import { eq } from 'drizzle-orm';
import { ReserveMode, StoreRole } from '../../../common/enums';
import { basketStores, stores, tasks } from '../../../database/schema';
import {
  createWavesEngine,
  ENGINE_TEST_TIMEOUT_MS,
  type WavesEngine,
} from '../testing/waves-engine.testing';

const MONDAY_0005 = new Date('2026-12-07T00:05:00+05:00');

describe('wave start and reserve stores (BE-2.18, PGlite)', () => {
  let engine: WavesEngine;

  beforeAll(async () => {
    engine = await createWavesEngine(MONDAY_0005);
  }, ENGINE_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await engine.database.close();
  });

  it('a «full» reserve gets a task at wave start, a «missing only» reserve waits for the primary', async () => {
    const { db } = engine.database;
    const { fixture } = engine;
    const [chilanzar] = await db
      .select()
      .from(stores)
      .where(eq(stores.id, fixture.storeIds.makroChilanzar));
    const reserve = (name: string, reserveMode: ReserveMode) => ({
      chainId: fixture.chainIds.makro,
      cityId: chilanzar?.cityId ?? '',
      name,
      role: StoreRole.Reserve,
      reserveMode,
    });
    const [full, missing] = await db
      .insert(stores)
      .values([
        reserve('Makro Сергели', ReserveMode.Full),
        reserve('Makro Яшнабад', ReserveMode.MissingOnly),
      ])
      .returning();
    await db.insert(basketStores).values(
      [full, missing].map((store) => ({
        basketId: fixture.basketId,
        storeId: store?.id ?? '',
      })),
    );

    await engine.tick.run();
    const storeIds = (
      await db.select({ storeId: tasks.storeId }).from(tasks)
    ).map((task) => task.storeId);
    expect(storeIds).toContain(full?.id);
    expect(storeIds).not.toContain(missing?.id);
  });
});
