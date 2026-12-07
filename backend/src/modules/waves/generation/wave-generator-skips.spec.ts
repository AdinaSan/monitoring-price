import { eq } from 'drizzle-orm';
import { BasketVersionStatus } from '../../../common/enums';
import {
  basketSchedules,
  basketStores,
  basketVersions,
  waves,
} from '../../../database/schema';
import {
  createWavesEngine,
  ENGINE_TEST_TIMEOUT_MS,
  type WavesEngine,
} from '../testing/waves-engine.testing';

const MONDAY_0005 = new Date('2026-12-07T00:05:00+05:00');

describe('WaveGenerator and WavePlanner: baskets without a wave (PGlite)', () => {
  let engine: WavesEngine;

  beforeEach(async () => {
    engine = await createWavesEngine(MONDAY_0005);
  }, ENGINE_TEST_TIMEOUT_MS);

  afterEach(async () => {
    await engine.database.close();
  });

  it('skips a basket with nothing to collect and creates no wave', async () => {
    const { db } = engine.database;
    await db
      .delete(basketStores)
      .where(eq(basketStores.basketId, engine.fixture.basketId));
    const result = await engine.tick.run();
    expect(result.created).toEqual([]);
    expect(result.skipped).toEqual([
      { basket_code: 'KVI', code: 'BASKET_NOTHING_TO_COLLECT' },
    ]);
    expect(await db.select().from(waves)).toHaveLength(0);
  });

  it('does not plan a basket with an inactive schedule or without an active version', async () => {
    const { db } = engine.database;
    await db.update(basketSchedules).set({ isActive: false });
    expect(await engine.planner.due(engine.clock.now())).toEqual([]);
    await db.update(basketSchedules).set({ isActive: true });
    await db
      .update(basketVersions)
      .set({ status: BasketVersionStatus.Superseded })
      .where(eq(basketVersions.id, engine.fixture.versionIds.v2));
    expect(await engine.planner.due(engine.clock.now())).toEqual([]);
    const preview = await engine.planner.preview(
      engine.fixture.basketId,
      engine.clock.now(),
    );
    expect(preview?.blockers).toEqual(['no_active_version']);
  });
});
