import { and, asc, eq } from 'drizzle-orm';
import {
  AssignmentKind,
  BasketVersionStatus,
  MarketStatus,
  RowStatus,
} from '../../../common/enums';
import {
  type DomainEvent,
  DomainEventType,
} from '../../../common/events/domain-events';
import { MS_PER_DAY } from '../../../common/time/clock';
import {
  auditLog,
  basketCompetitors,
  basketSchedules,
  basketStores,
  basketVersions,
  taskRows,
  tasks,
  waveCompetitors,
  waves,
} from '../../../database/schema';
import {
  createWavesEngine,
  ENGINE_TEST_TIMEOUT_MS,
  type WavesEngine,
} from '../testing/waves-engine.testing';
import { GenerationTrigger } from './wave-generator.service';

const MONDAY_0005 = new Date('2026-12-07T00:05:00+05:00');
const WEEK_MS = 7 * MS_PER_DAY;

describe('WaveGenerator and WavePlanner (PGlite)', () => {
  let engine: WavesEngine;

  const waveRows = () =>
    engine.database.db.select().from(waves).orderBy(asc(waves.startsAt));
  const taskRowsOf = (waveId: string) =>
    engine.database.db.select().from(tasks).where(eq(tasks.waveId, waveId));
  const frozenChains = async (waveId: string) =>
    (
      await engine.database.db
        .select({ chainId: waveCompetitors.chainId })
        .from(waveCompetitors)
        .where(eq(waveCompetitors.waveId, waveId))
    )
      .map((row) => row.chainId)
      .sort();

  beforeAll(async () => {
    engine = await createWavesEngine(MONDAY_0005);
  }, ENGINE_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await engine.database.close();
  });

  it('creates the Monday wave with frozen competitors, tasks, rows and permanent operators', async () => {
    const { fixture } = engine;
    const events: DomainEvent[] = [];
    const off = engine.events.subscribe((event) => {
      events.push(event);
    });
    const result = await engine.tick.run();
    off();

    expect(result.created).toEqual([
      expect.objectContaining({
        basket_code: 'KVI',
        iso_year: 2026,
        number: 50,
        tasks: 3,
        rows: 9,
      }),
    ]);
    const [wave] = await waveRows();
    expect(wave).toMatchObject({
      basketVersionId: fixture.versionIds.v2,
      startsAt: new Date('2026-12-07T00:00:00+05:00'),
      endsAt: new Date('2026-12-10T00:00:00+05:00'),
      weightsFrozenAt: MONDAY_0005,
    });
    const waveId = wave?.id ?? '';
    // Архивная сеть «Old» не фиксируется; маркеты архивные, архивной сети и не-конкурента — без заданий.
    expect(await frozenChains(waveId)).toEqual(
      [fixture.chainIds.makro, fixture.chainIds.havas].sort(),
    );
    const byStore = new Map(
      (await taskRowsOf(waveId)).map((task) => [task.storeId, task]),
    );
    expect([...byStore.keys()].sort()).toEqual(
      [
        fixture.storeIds.makroChilanzar,
        fixture.storeIds.makroSamarkand,
        fixture.storeIds.havasYunusabad,
      ].sort(),
    );
    expect(byStore.get(fixture.storeIds.makroChilanzar)).toMatchObject({
      regionId: fixture.regionIds.tashkent,
      operatorId: fixture.operatorIds.tashkent,
      assignmentKind: AssignmentKind.Permanent,
      status: MarketStatus.NotStarted,
    });
    expect(byStore.get(fixture.storeIds.makroSamarkand)).toMatchObject({
      regionId: fixture.regionIds.samarkand,
      operatorId: fixture.operatorIds.samarkand,
    });
    // Закреплённый оператор отключён — маркет свободен.
    expect(byStore.get(fixture.storeIds.havasYunusabad)).toMatchObject({
      operatorId: null,
      assignmentKind: null,
    });
    // После коммита — «Новое задание» каждому назначенному оператору (BE-3.11).
    const assigned = events.filter(
      (event) => event.type === DomainEventType.TasksAssigned,
    );
    expect(assigned).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          waveId,
          operatorId: fixture.operatorIds.tashkent,
          taskIds: [byStore.get(fixture.storeIds.makroChilanzar)?.id],
        }),
        expect.objectContaining({
          waveId,
          operatorId: fixture.operatorIds.samarkand,
          taskIds: [byStore.get(fixture.storeIds.makroSamarkand)?.id],
        }),
      ]),
    );
    expect(assigned).toHaveLength(2);
    const rows = await engine.database.db
      .select()
      .from(taskRows)
      .innerJoin(tasks, eq(tasks.id, taskRows.taskId))
      .where(eq(tasks.waveId, waveId));
    expect(rows).toHaveLength(9);
    expect(
      rows.every(
        ({ task_rows: row, tasks: task }) =>
          row.status === RowStatus.NotMarked && row.storeId === task.storeId,
      ),
    ).toBe(true);
    const [audit] = await engine.database.db
      .select()
      .from(auditLog)
      .where(eq(auditLog.entityId, waveId));
    expect(audit).toMatchObject({
      entity: 'waves',
      action: 'generate',
      actorId: null,
    });
  });

  it('is idempotent: repeated and concurrent generation return the same wave', async () => {
    const publish = jest.spyOn(engine.events, 'publish');
    expect((await engine.tick.run()).created).toEqual([]);
    const [wave] = await waveRows();
    const due = await engine.planner.due(engine.clock.now());
    expect(due).toEqual([]);
    const window = {
      isoYear: wave?.isoYear ?? 0,
      week: wave?.number ?? 0,
      startDate: { year: 2026, month: 12, day: 7 },
      startsAt: wave?.startsAt ?? new Date(),
      endsAt: wave?.endsAt ?? new Date(),
    };
    const command = {
      basketId: engine.fixture.basketId,
      window,
      trigger: GenerationTrigger.Manual,
      actor: null,
    };
    const results = await Promise.all([
      engine.generator.generate(command),
      engine.generator.generate(command),
    ]);
    expect(results.map((r) => [r.waveId, r.created])).toEqual([
      [wave?.id, false],
      [wave?.id, false],
    ]);
    expect(await waveRows()).toHaveLength(1);
    expect(publish).not.toHaveBeenCalled();
    publish.mockRestore();
  });

  it('keeps the current wave frozen while basket edits apply from the next wave', async () => {
    const { db } = engine.database;
    const { fixture } = engine;
    const [current] = await waveRows();
    const currentId = current?.id ?? '';
    const tasksBefore = (await taskRowsOf(currentId)).length;

    await db
      .delete(basketCompetitors)
      .where(
        and(
          eq(basketCompetitors.basketId, fixture.basketId),
          eq(basketCompetitors.chainId, fixture.chainIds.havas),
        ),
      );
    await db
      .insert(basketCompetitors)
      .values({ basketId: fixture.basketId, chainId: fixture.chainIds.other });
    await db
      .delete(basketStores)
      .where(eq(basketStores.storeId, fixture.storeIds.makroSamarkand));
    const [v3] = await db
      .insert(basketVersions)
      .values({
        basketId: fixture.basketId,
        version: 3,
        status: BasketVersionStatus.Draft,
      })
      .returning();
    await db
      .update(basketSchedules)
      .set({ collectionDays: 5 })
      .where(eq(basketSchedules.basketId, fixture.basketId));

    expect(await frozenChains(currentId)).toEqual(
      [fixture.chainIds.makro, fixture.chainIds.havas].sort(),
    );
    expect(await taskRowsOf(currentId)).toHaveLength(tasksBefore);
    expect((await waveRows())[0]?.basketVersionId).toBe(fixture.versionIds.v2);

    engine.clock.advance(WEEK_MS);
    const next = await engine.tick.run();
    expect(next.created).toEqual([
      expect.objectContaining({ number: 51, tasks: 2 }),
    ]);
    const nextWave = (await waveRows())[1];
    expect(nextWave?.endsAt).toEqual(new Date('2026-12-19T00:00:00+05:00'));
    expect(await frozenChains(nextWave?.id ?? '')).toEqual(
      [fixture.chainIds.makro, fixture.chainIds.other].sort(),
    );
    expect(v3?.status).toBe(BasketVersionStatus.Draft);
  });
});
