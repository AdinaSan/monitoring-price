import { HttpStatus } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import {
  AssignmentKind,
  BasketFrequency,
  UserRole,
  UserStatus,
} from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import {
  auditLog,
  botOutbox,
  userRegions,
  users,
} from '../src/database/schema';
import { BasketOperatorsChangeSchema } from '../src/modules/baskets/basket-operators/basket-operators.dto';
import { BasketStoreOperatorSource } from '../src/modules/baskets/baskets.constants';
import { BasketStorePageSchema } from '../src/modules/baskets/dto/basket-links.dto';
import { BasketSchema } from '../src/modules/baskets/dto/basket.dto';
import {
  GenerateWaveResultSchema,
  NextWavePreviewSchema,
} from '../src/modules/waves/dto/wave-actions.dto';
import { WaveTaskPageSchema } from '../src/modules/waves/dto/wave-task.dto';
import { WaveDetailSchema } from '../src/modules/waves/dto/wave.dto';
import { WaveBlocker } from '../src/modules/waves/planning/wave-planner.service';
import { LOGINS } from './fixtures/admin-fixtures';
import {
  type AssignmentsFixture,
  seedAssignmentsFixture,
} from './fixtures/assignments-fixture';
import { type AdminClient, adminClient } from './utils/admin-client';
import {
  createDbTestApp,
  DB_TEST_TIMEOUT_MS,
  type DbTestApp,
  loginAs,
} from './utils/create-db-test-app';
import { setClock } from './utils/dev-seed';
import { errorOf } from './utils/operator-access';

/** Четверг, 24 декабря 2026, 10:00 по Ташкенту. */
const THURSDAY = new Date('2026-12-24T10:00:00+05:00');

/**
 * Запрос заказчика 24.12.2026: операторы выбираются в самой корзине (при создании и в карточке),
 * сроки волны — датами начала и окончания.
 */
describe('Basket operators and wave dates (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let superadmin: AdminClient;
  let manager: AdminClient;
  let fixture: AssignmentsFixture;
  let second: string;
  let waveId: string;

  const operatorsOfWave = async () => {
    const page = WaveTaskPageSchema.parse(
      (await superadmin.get(`/waves/${waveId}/tasks`)).body,
    );
    return new Map(
      page.items.map((task) => [
        task.store.id,
        { operator: task.operator?.id ?? null, kind: task.assignment_kind },
      ]),
    );
  };

  beforeAll(async () => {
    ctx = await createDbTestApp();
    setClock(ctx.clock, THURSDAY);
    fixture = await seedAssignmentsFixture(ctx);
    const { db } = ctx.database;
    const [row] = await db
      .insert(users)
      .values({
        role: UserRole.Operator,
        status: UserStatus.Active,
        fullName: 'Я Второй',
        phone: '+998901234501',
        telegramId: 900_200,
      })
      .returning();
    second = row?.id ?? '';
    await db
      .insert(userRegions)
      .values({ userId: second, regionId: ctx.fixtures.regions.tashkent });
    superadmin = adminClient(
      ctx.app,
      await loginAs(ctx.app, LOGINS.superadmin),
    );
    manager = adminClient(ctx.app, await loginAs(ctx.app, LOGINS.manager));
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('creates a basket with operators and dates in one request', async () => {
    const created = await superadmin.post('/baskets', {
      code: 'SKVI',
      name: 'SKVI',
      operator_ids: [fixture.operator.tashkent, fixture.operator.tashkent],
      schedule: {
        frequency: BasketFrequency.Once,
        start_date: '2026-12-28',
        end_date: '2026-12-30',
      },
    });
    expect(created.status).toBe(HttpStatus.CREATED);
    const basket = BasketSchema.parse(created.body);
    expect(basket.operators.map((item) => item.id)).toEqual([
      fixture.operator.tashkent,
    ]);
    expect(basket.schedule).toMatchObject({
      frequency: BasketFrequency.Once,
      start_date: '2026-12-28',
      end_date: '2026-12-30',
      start_weekday: 1,
      collection_days: 3,
    });
    const next = NextWavePreviewSchema.parse(
      (await superadmin.get(`/baskets/${basket.id}/next-wave`)).body,
    );
    expect(next).toMatchObject({
      start_date: '2026-12-28',
      ends_at: '2026-12-30T19:00:00.000Z',
    });
  });

  it('creates nothing when an operator is unknown or is an office user', async () => {
    const response = await superadmin.post('/baskets', {
      code: 'BROKEN',
      name: 'Broken',
      operator_ids: [ctx.fixtures.users.manager],
    });
    expect(response.status).toBe(HttpStatus.NOT_FOUND);
    expect(errorOf(response.body).details).toMatchObject({
      field: 'operator_ids',
      operator_ids: [ctx.fixtures.users.manager],
    });
    const list = await superadmin.get('/baskets?q=BROKEN');
    expect(list.body).toMatchObject({ items: [] });
  });

  it.each([
    [{ frequency: 'once' }, 'start_date', 'start_required'],
    [{ frequency: 'week' }, 'start_date', 'start_required'],
    [
      { frequency: 'week', end_date: '2026-12-30' },
      'start_date',
      'end_without_start',
    ],
    [
      { frequency: 'week', start_date: '2026-12-28', end_date: '2026-12-27' },
      'end_date',
      'end_before_start',
    ],
    [
      { frequency: 'week', start_date: '2026-12-28', end_date: '2027-01-04' },
      'end_date',
      'longer_than_period',
    ],
  ])('rejects the schedule %j', async (body, path, message) => {
    const response = await superadmin.put(
      `/baskets/${fixture.basketId}/schedule`,
      body,
    );
    expect(response.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(errorOf(response.body).details).toMatchObject({
      fields: [expect.objectContaining({ path, message })],
    });
  });

  it('starts a wave now with a chosen end date', async () => {
    const past = await superadmin.post(
      `/baskets/${fixture.basketId}/waves/generate`,
      { end_date: '2026-12-23' },
    );
    expect(past.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
    const generated = GenerateWaveResultSchema.parse(
      (
        await superadmin.post(`/baskets/${fixture.basketId}/waves/generate`, {
          end_date: '2026-12-26',
        })
      ).body,
    );
    waveId = generated.wave.id;
    expect(generated).toMatchObject({
      created: true,
      wave: { ends_at: '2026-12-26T19:00:00.000Z' },
    });
    // Операторов у корзины ещё нет — все маркеты свободны.
    expect(
      [...(await operatorsOfWave()).values()].every(
        (task) => task.operator === null,
      ),
    ).toBe(true);
  });

  it('shares the stores of the running wave between basket operators by region', async () => {
    const one = BasketOperatorsChangeSchema.parse(
      (
        await superadmin.put(`/baskets/${fixture.basketId}/operators`, {
          operator_ids: [fixture.operator.tashkent],
          apply_to_active_waves: true,
        })
      ).body,
    );
    expect(one.applied_to_tasks).toBe(2);
    expect(one.items).toEqual([
      expect.objectContaining({
        id: fixture.operator.tashkent,
        stores_in_regions: 2,
      }),
    ]);

    const two = BasketOperatorsChangeSchema.parse(
      (
        await superadmin.put(`/baskets/${fixture.basketId}/operators`, {
          operator_ids: [fixture.operator.tashkent, second],
          apply_to_active_waves: true,
        })
      ).body,
    );
    expect(two.applied_to_tasks).toBe(1);
    const wave = await operatorsOfWave();
    expect(
      [
        wave.get(fixture.store.tk1)?.operator,
        wave.get(fixture.store.tk2)?.operator,
      ].sort(),
    ).toEqual([fixture.operator.tashkent, second].sort());
    expect(wave.get(fixture.store.tk1)?.kind).toBe(AssignmentKind.Basket);
    // В Самарканде операторов корзины нет.
    expect(wave.get(fixture.store.sa1)).toEqual({ operator: null, kind: null });
    const told = await ctx.database.db
      .select()
      .from(botOutbox)
      .where(eq(botOutbox.userId, second));
    expect(told).toHaveLength(1);
  });

  it('tells who collects each store; a pinned operator wins', async () => {
    await superadmin.put(`/assignments/stores/${fixture.store.tk1}`, {
      operator_id: second,
    });
    const page = BasketStorePageSchema.parse(
      (await superadmin.get(`/baskets/${fixture.basketId}/stores`)).body,
    );
    const rows = new Map(page.items.map((row) => [row.store_id, row]));
    expect(rows.get(fixture.store.tk1)).toMatchObject({
      operator_source: BasketStoreOperatorSource.Store,
      operators: [{ id: second }],
    });
    expect(rows.get(fixture.store.tk2)?.operator_source).toBe(
      BasketStoreOperatorSource.Basket,
    );
    expect(rows.get(fixture.store.tk2)?.operators).toHaveLength(2);
    expect(rows.get(fixture.store.sa1)).toMatchObject({
      operator_source: null,
      operators: [],
    });
  });

  it('frees the stores of a removed operator; the default keeps the running wave', async () => {
    const before = await operatorsOfWave();
    await superadmin.put(`/baskets/${fixture.basketId}/operators`, {
      operator_ids: [],
    });
    expect(await operatorsOfWave()).toEqual(before);
    const cleared = BasketOperatorsChangeSchema.parse(
      (
        await superadmin.put(`/baskets/${fixture.basketId}/operators`, {
          operator_ids: [],
          apply_to_active_waves: true,
        })
      ).body,
    );
    expect(cleared).toEqual({ items: [], applied_to_tasks: 2 });
    expect(
      (
        await manager.put(`/baskets/${fixture.basketId}/operators`, {
          operator_ids: [],
        })
      ).status,
    ).toBe(HttpStatus.FORBIDDEN);
  });

  it('moves the end date of the running wave, not of a finished one', async () => {
    const moved = await superadmin.patch(`/waves/${waveId}`, {
      end_date: '2026-12-29',
    });
    expect(WaveDetailSchema.parse(moved.body).ends_at).toBe(
      '2026-12-29T19:00:00.000Z',
    );
    const tooFar = await superadmin.patch(`/waves/${waveId}`, {
      end_date: '2027-01-24',
    });
    expect(errorOf(tooFar.body).details).toMatchObject({
      fields: [{ path: 'end_date', code: 'end_date_too_far' }],
    });
    // У волны есть маркет Самарканда — менеджеру Ташкента срок не изменить.
    const foreign = await manager.patch(`/waves/${waveId}`, {
      end_date: '2026-12-28',
    });
    expect(foreign.status).toBe(HttpStatus.FORBIDDEN);
    const audit = await ctx.database.db
      .select({ action: auditLog.action })
      .from(auditLog)
      .where(and(eq(auditLog.entity, 'waves'), eq(auditLog.entityId, waveId)));
    expect(audit.map((row) => row.action)).toContain('update');

    await superadmin.post(`/waves/${waveId}/close`);
    const closed = await superadmin.patch(`/waves/${waveId}`, {
      end_date: '2026-12-30',
    });
    expect(errorOf(closed.body).code).toBe(ErrorCode.WAVE_CLOSED);
  });

  it('a one-off wave whose dates are used up needs new dates', async () => {
    await superadmin.put(`/baskets/${fixture.basketId}/schedule`, {
      frequency: BasketFrequency.Once,
      start_date: '2026-12-24',
      end_date: '2026-12-25',
    });
    const next = NextWavePreviewSchema.parse(
      (await superadmin.get(`/baskets/${fixture.basketId}/next-wave`)).body,
    );
    expect(next.blockers).toEqual([WaveBlocker.ScheduleFinished]);
    expect(next.start_date).toBeNull();
  });
});
