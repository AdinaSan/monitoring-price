import { HttpStatus } from '@nestjs/common';
import { BasketFrequency, MarketStatus, WaveStatus } from '../src/common/enums';
import { MS_PER_DAY } from '../src/common/time/clock';
import {
  BasketPageSchema,
  BasketSchema,
} from '../src/modules/baskets/dto/basket.dto';
import { QueuesOverviewSchema } from '../src/modules/queue/dto/queue.dto';
import { SchedulerTickResultSchema } from '../src/modules/waves/scheduler/scheduler-tick.dto';
import {
  GenerateWaveResultSchema,
  NextWavePreviewSchema,
} from '../src/modules/waves/dto/wave-actions.dto';
import { WaveTaskPageSchema } from '../src/modules/waves/dto/wave-task.dto';
import {
  WaveDetailSchema,
  WavePageSchema,
} from '../src/modules/waves/dto/wave.dto';
import { LOGINS } from './fixtures/admin-fixtures';
import { type AdminClient, adminClient } from './utils/admin-client';
import {
  createDbTestApp,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { seedDevData, setClock } from './utils/dev-seed';
import { errorOf } from './utils/operator-access';

const SUNDAY_2300 = new Date('2026-12-13T23:00:00+05:00');
const MONDAY_0005 = new Date('2026-12-14T00:05:00+05:00');
const THURSDAY_0000 = new Date('2026-12-17T00:00:00+05:00');
const SEED_TIMEOUT_MS = 180_000;

/**
 * Приёмка спринта S2: «система сама создаёт волну и задания по расписанию корзины».
 * Dev-сид (KVI v2 активна, First Price, конкуренты и маркеты из Excel) → расписание KVI
 * «неделя, понедельник» → часы на пн 00:05 по Ташкенту → тик планировщика → волна с
 * заданиями и строками; повтор тика ничего не создаёт; по сроку волна закрывается.
 */
describe('S2 acceptance: the scheduler creates the KVI wave with tasks and rows (e2e, dev seed)', () => {
  let ctx: DbTestApp;
  let superadmin: AdminClient;
  let kvi: ReturnType<typeof BasketSchema.parse>;
  let waveId: string;

  const tick = async () => {
    const response = await superadmin.post('/queues/scheduler/run');
    expect(response.status).toBe(HttpStatus.OK);
    return SchedulerTickResultSchema.parse(response.body);
  };

  /** Переводит часы и входит заново: сессия админки живёт 12 ч. */
  const moveClock = async (at: Date) => {
    setClock(ctx.clock, at);
    superadmin = adminClient(
      ctx.app,
      await loginAs(ctx.app, LOGINS.superadmin),
    );
  };

  beforeAll(async () => {
    ctx = await createDbTestApp();
    await seedDevData(ctx.database.db);
    await moveClock(SUNDAY_2300);
    const baskets = BasketPageSchema.parse(
      (await superadmin.get('/baskets?q=KVI')).body,
    );
    const found = baskets.items.find((basket) => basket.code === 'KVI');
    if (found === undefined) {
      throw new Error('KVI basket is not seeded');
    }
    kvi = found;
  }, SEED_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('runs without Redis: the queue is disabled, the tick still works over HTTP', async () => {
    const overview = QueuesOverviewSchema.parse(
      (await superadmin.get('/queues')).body,
    );
    expect(overview.state).toBe('disabled');
    expect(overview.queues[0]?.counts).toBeNull();
    const result = await tick();
    expect(result.created).toEqual([]);
  });

  it('configures KVI weekly on Monday and previews the next wave', async () => {
    const response = await superadmin.put(`/baskets/${kvi.id}/schedule`, {
      frequency: BasketFrequency.Week,
      start_weekday: 1,
      collection_days: 3,
    });
    expect(BasketSchema.parse(response.body).schedule).toMatchObject({
      frequency: 'week',
      start_weekday: 1,
    });
    const preview = NextWavePreviewSchema.parse(
      (await superadmin.get(`/baskets/${kvi.id}/next-wave`)).body,
    );
    expect(preview).toMatchObject({
      blockers: [],
      due_now: false,
      iso_year: 2026,
      number: 51,
      start_date: '2026-12-14',
      starts_at: '2026-12-13T19:00:00.000Z',
      ends_at: '2026-12-16T19:00:00.000Z',
    });
  });

  it('sprint acceptance: Monday 00:05 Tashkent → scheduler tick → KVI wave with tasks and rows', async () => {
    await moveClock(MONDAY_0005);
    const result = await tick();
    const created = result.created.find((wave) => wave.basket_code === 'KVI');
    expect(created).toMatchObject({ iso_year: 2026, number: 51 });
    waveId = created?.wave_id ?? '';

    const wave = WaveDetailSchema.parse(
      (await superadmin.get(`/waves/${waveId}`)).body,
    );
    expect(wave).toMatchObject({
      status: WaveStatus.Active,
      basket: { code: 'KVI' },
      basket_version: { id: kvi.active_version?.id, version: 2 },
      starts_at: '2026-12-13T19:00:00.000Z',
      ends_at: '2026-12-16T19:00:00.000Z',
    });
    expect(wave.competitors).toHaveLength(kvi.competitors_count);
    expect(wave.counts.total).toBe(kvi.stores_count);
    expect(wave.counts.not_started).toBe(kvi.stores_count);

    const tasks = WaveTaskPageSchema.parse(
      (await superadmin.get(`/waves/${waveId}/tasks?page_size=100`)).body,
    );
    expect(tasks.meta.total).toBe(kvi.stores_count);
    for (const task of tasks.items) {
      expect(task).toMatchObject({
        status: MarketStatus.NotStarted,
        rows_marked: 0,
      });
      expect(task.rows_total).toBe(kvi.active_version?.items_count);
    }
    expect(created?.rows).toBe(
      kvi.stores_count * (kvi.active_version?.items_count ?? 0),
    );
  });

  it('a repeated tick does not duplicate the wave', async () => {
    expect((await tick()).created).toEqual([]);
    const week = WavePageSchema.parse(
      (await superadmin.get('/waves?iso_year=2026&number=51')).body,
    );
    expect(
      week.items.filter((item) => item.basket.code === 'KVI'),
    ).toHaveLength(1);
  });

  it('closes the wave at the deadline: not started → not collected', async () => {
    await moveClock(THURSDAY_0000);
    const result = await tick();
    expect(result.closed).toContainEqual(
      expect.objectContaining({
        wave_id: waveId,
        reason: 'deadline',
        not_collected: kvi.stores_count,
      }),
    );
    const wave = WaveDetailSchema.parse(
      (await superadmin.get(`/waves/${waveId}`)).body,
    );
    expect(wave).toMatchObject({
      status: WaveStatus.Closed,
      close_reason: 'deadline',
      unapproved: kvi.stores_count,
    });
    expect(wave.counts.not_collected).toBe(kvi.stores_count);
    const close = await superadmin.post(`/waves/${waveId}/close`);
    expect(errorOf(close.body).code).toBe('WAVE_CLOSED');
  });

  it('the next Monday creates the next wave only', async () => {
    await moveClock(new Date(MONDAY_0005.getTime() + 7 * MS_PER_DAY));
    const result = await tick();
    expect(
      result.created.map((wave) => [wave.basket_code, wave.number]),
    ).toEqual(expect.arrayContaining([['KVI', 52]]));
  });

  it('"generate now" starts a second collection in the same week; a repeated click does not (Q-61)', async () => {
    const generate = async () =>
      GenerateWaveResultSchema.parse(
        (await superadmin.post(`/baskets/${kvi.id}/waves/generate`)).body,
      );
    const kviOfWeek = async () =>
      WavePageSchema.parse(
        (await superadmin.get('/waves?iso_year=2026&number=52')).body,
      ).items.filter((item) => item.basket.code === 'KVI');
    expect(await kviOfWeek()).toHaveLength(1);

    const manual = await generate();
    expect(manual.created).toBe(true);
    expect(manual.wave).toMatchObject({ iso_year: 2026, number: 52 });
    expect(await generate()).toMatchObject({
      created: false,
      wave: { id: manual.wave.id },
    });
    expect(await kviOfWeek()).toHaveLength(2);

    // Плановый сбор следующей недели ручной не отменяет.
    await moveClock(new Date(MONDAY_0005.getTime() + 14 * MS_PER_DAY));
    expect(
      (await tick()).created.map((wave) => [wave.basket_code, wave.number]),
    ).toEqual(expect.arrayContaining([['KVI', 53]]));
  });
});
