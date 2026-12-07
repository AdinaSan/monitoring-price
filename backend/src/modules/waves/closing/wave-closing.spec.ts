import { eq } from 'drizzle-orm';
import {
  LockReleaseReason,
  MarketStatus,
  WaveCloseReason,
  WaveStatus,
} from '../../../common/enums';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import {
  type DomainEvent,
  DomainEventType,
} from '../../../common/events/domain-events';
import { MS_PER_DAY, MS_PER_HOUR } from '../../../common/time/clock';
import { taskLocks, tasks, waves } from '../../../database/schema';
import {
  createWavesEngine,
  ENGINE_TEST_TIMEOUT_MS,
  type WavesEngine,
} from '../testing/waves-engine.testing';

const MONDAY_0005 = new Date('2026-12-07T00:05:00+05:00');
const ACTOR = {
  actorId: '',
  ip: '127.0.0.1',
  userAgent: 'jest',
  requestId: 'req-close',
};

describe('Wave deadline and early close (PGlite)', () => {
  let engine: WavesEngine;
  let waveId: string;

  const taskOf = async (storeId: string) => {
    const [task] = await engine.database.db
      .select()
      .from(tasks)
      .where(eq(tasks.storeId, storeId));
    if (task === undefined) {
      throw new Error('task missing');
    }
    return task;
  };

  beforeAll(async () => {
    engine = await createWavesEngine(MONDAY_0005);
    const result = await engine.tick.run();
    waveId = result.created[0]?.wave_id ?? '';
  }, ENGINE_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await engine.database.close();
  });

  it('does nothing before the deadline', async () => {
    engine.clock.advance(2 * MS_PER_DAY);
    const result = await engine.deadline.process(engine.clock.now());
    expect(result.closed).toEqual([]);
  });

  it('at the deadline: not started → not collected, in progress → collected, wave closed', async () => {
    const { db } = engine.database;
    const { fixture } = engine;
    const inProgress = await taskOf(fixture.storeIds.makroChilanzar);
    const lockedAt = engine.clock.now();
    await db
      .update(tasks)
      .set({ status: MarketStatus.InProgress, startedAt: lockedAt })
      .where(eq(tasks.id, inProgress.id));
    await db.insert(taskLocks).values({
      taskId: inProgress.id,
      lockedBy: fixture.operatorIds.tashkent,
      lockedAt,
      lastActivityAt: lockedAt,
      expiresAt: new Date(lockedAt.getTime() + MS_PER_HOUR),
    });
    const collected = await taskOf(fixture.storeIds.makroSamarkand);
    await db
      .update(tasks)
      .set({ status: MarketStatus.Collected })
      .where(eq(tasks.id, collected.id));
    const events: DomainEvent[] = [];
    const off = engine.events.subscribe((event) => {
      events.push(event);
    });

    engine.clock.advance(MS_PER_DAY - 5 * 60_000); // Чт 00:00 Ташкент — ровно срок.
    const result = await engine.tick.run();

    expect(result.closed).toEqual([
      {
        wave_id: waveId,
        reason: WaveCloseReason.Deadline,
        not_collected: 1,
        auto_finished: 1,
      },
    ]);
    expect(await taskOf(fixture.storeIds.havasYunusabad)).toMatchObject({
      status: MarketStatus.NotCollected,
      version: 2,
    });
    expect(await taskOf(fixture.storeIds.makroChilanzar)).toMatchObject({
      status: MarketStatus.Collected,
      collectedBy: fixture.operatorIds.tashkent,
      collectedAt: engine.clock.now(),
    });
    expect(await taskOf(fixture.storeIds.makroSamarkand)).toMatchObject({
      status: MarketStatus.Collected,
      version: collected.version,
    });
    const [lock] = await db
      .select()
      .from(taskLocks)
      .where(eq(taskLocks.taskId, inProgress.id));
    expect(lock).toMatchObject({
      releasedAt: engine.clock.now(),
      releaseReason: LockReleaseReason.WaveClosed,
    });
    const [wave] = await db.select().from(waves).where(eq(waves.id, waveId));
    expect(wave).toMatchObject({
      status: WaveStatus.Closed,
      closeReason: WaveCloseReason.Deadline,
      closedBy: null,
    });
    off();
    const notCollected = await taskOf(fixture.storeIds.havasYunusabad);
    expect(events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: DomainEventType.TaskReleased,
          taskId: inProgress.id,
          waveId,
          regionId: inProgress.regionId,
          operatorId: fixture.operatorIds.tashkent,
          reason: LockReleaseReason.WaveClosed,
        }),
        expect.objectContaining({
          type: DomainEventType.TaskChanged,
          taskId: inProgress.id,
          status: MarketStatus.Collected,
        }),
        expect.objectContaining({
          type: DomainEventType.TaskChanged,
          taskId: notCollected.id,
          status: MarketStatus.NotCollected,
        }),
      ]),
    );
    expect(events).toHaveLength(3);
  });

  it('is safe to run again', async () => {
    expect((await engine.tick.run()).closed).toEqual([]);
  });

  it('closes a wave early by a manager and refuses to close it twice', async () => {
    const { db } = engine.database;
    engine.clock.advance(4 * MS_PER_DAY); // Пн 14 дек — следующая волна.
    const created = await engine.tick.run();
    const nextId = created.created[0]?.wave_id ?? '';
    const actor = { ...ACTOR, actorId: engine.fixture.operatorIds.tashkent };

    const closed = await engine.closing.closeManually(nextId, actor);
    expect(closed).toEqual({
      waveId: nextId,
      reason: WaveCloseReason.Manual,
      notCollected: 3,
      autoFinished: 0,
    });
    const [wave] = await db.select().from(waves).where(eq(waves.id, nextId));
    expect(wave).toMatchObject({
      closeReason: WaveCloseReason.Manual,
      closedBy: actor.actorId,
    });
    await expect(
      engine.closing.closeManually(nextId, actor),
    ).rejects.toMatchObject({
      code: ErrorCode.WAVE_CLOSED,
    });
  });
});
