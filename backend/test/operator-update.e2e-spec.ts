import { HttpStatus } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { MarketStatus } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { tasks } from '../src/database/schema';
import { StoreAssignmentPageSchema } from '../src/modules/assignments/dto/assignment.dto';
import {
  OperatorPageSchema,
  OperatorSchema,
  OperatorWithInvitationSchema,
} from '../src/modules/operators/dto/operator.dto';
import { RegionSchema } from '../src/modules/regions/dto/region.dto';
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
import { clients, errorOf, tokenOf } from './utils/operator-access';

describe('Operator profile update: name, phone, regions (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let superadmin: AdminClient;
  let manager: AdminClient;
  let fx: AssignmentsFixture;
  let regions: { tashkent: string; samarkand: string };

  const patch = (
    client: AdminClient,
    body: object,
    id = fx.operator.tashkent,
  ) => client.patch(`/operators/${id}`, body);
  const taskOf = async (storeId: string) => {
    const [row] = await ctx.database.db
      .select()
      .from(tasks)
      .where(eq(tasks.storeId, storeId));
    if (row === undefined) throw new Error('Task is missing');
    return row;
  };

  beforeAll(async () => {
    ctx = await createDbTestApp();
    fx = await seedAssignmentsFixture(ctx);
    ({ regions } = ctx.fixtures);
    superadmin = adminClient(
      ctx.app,
      await loginAs(ctx.app, LOGINS.superadmin),
    );
    manager = adminClient(ctx.app, await loginAs(ctx.app, LOGINS.manager));
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('adds a second region: the operator becomes eligible for its stores', async () => {
    const updated = OperatorSchema.parse(
      (
        await patch(superadmin, {
          full_name: 'Оператор Двух Регионов',
          region_ids: [regions.tashkent, regions.samarkand],
        }).expect(HttpStatus.OK)
      ).body,
    );
    expect(updated.full_name).toBe('Оператор Двух Регионов');
    expect(updated.regions.map((region) => region.id)).toEqual([
      regions.tashkent,
      regions.samarkand,
    ]);
    for (const storeId of [fx.store.tk1, fx.store.sa1, fx.store.tk2]) {
      const assigned = await superadmin.put(`/assignments/stores/${storeId}`, {
        operator_id: fx.operator.tashkent,
      });
      expect(assigned.status).toBe(HttpStatus.OK);
    }
    const list = OperatorPageSchema.parse(
      (await superadmin.get(`/operators?region_id=${regions.samarkand}`)).body,
    );
    expect(list.items.map((item) => item.id)).toContain(fx.operator.tashkent);
    expect(list.meta.total).toBe(list.items.length);
  });

  it('a manager changes only own regions and never grants all of them', async () => {
    for (const body of [
      { region_ids: [regions.tashkent] },
      { all_regions: true },
    ]) {
      const denied = await patch(manager, body);
      expect(denied.status).toBe(HttpStatus.FORBIDDEN);
      expect(errorOf(denied.body).details).toMatchObject({
        reason: 'region_not_allowed',
      });
    }
    await patch(manager, { full_name: 'Имя от менеджера' }).expect(
      HttpStatus.OK,
    );
    const foreign = await patch(
      manager,
      { full_name: 'Нет' },
      fx.operator.samarkand,
    );
    expect(foreign.status).toBe(HttpStatus.FORBIDDEN);
  });

  it('rejects an empty or unknown region list and keeps the old one', async () => {
    for (const region_ids of [[], ['0194a1b2-0000-7000-8000-0000000000ff']]) {
      const response = await patch(superadmin, { region_ids });
      expect(response.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
      expect(errorOf(response.body).details).toMatchObject({
        fields: [{ path: 'region_ids' }],
      });
    }
    const card = OperatorSchema.parse(
      (await superadmin.get(`/operators/${fx.operator.tashkent}`)).body,
    );
    expect(card.regions).toHaveLength(2);
  });

  it('removing a region frees its assignments and untouched tasks, started ones stay', async () => {
    await superadmin
      .post(`/baskets/${fx.basketId}/waves/generate`)
      .expect(HttpStatus.OK);
    const started = await taskOf(fx.store.tk1);
    expect(started.operatorId).toBe(fx.operator.tashkent);
    await ctx.database.db
      .update(tasks)
      .set({ status: MarketStatus.InProgress })
      .where(eq(tasks.id, started.id));

    await patch(superadmin, { region_ids: [regions.samarkand] }).expect(
      HttpStatus.OK,
    );

    expect((await taskOf(fx.store.tk1)).operatorId).toBe(fx.operator.tashkent);
    expect(await taskOf(fx.store.tk2)).toMatchObject({
      operatorId: null,
      assignmentKind: null,
    });
    expect((await taskOf(fx.store.sa1)).operatorId).toBe(fx.operator.tashkent);
    const assignments = StoreAssignmentPageSchema.parse(
      (await superadmin.get(`/assignments?operator_id=${fx.operator.tashkent}`))
        .body,
    );
    expect(assignments.items.map((item) => item.store.id)).toEqual([
      fx.store.sa1,
    ]);
  });

  it('all regions include the ones created later', async () => {
    const all = OperatorSchema.parse(
      (await patch(superadmin, { all_regions: true }).expect(HttpStatus.OK))
        .body,
    );
    expect(all).toMatchObject({ all_regions: true });
    const created = RegionSchema.parse(
      (
        await superadmin
          .post('/regions', {
            code: 'UZ-BU',
            name_ru: 'Бухарская обл.',
            name_uz: 'Buxoro v.',
            name_en: 'Bukhara region',
          })
          .expect(HttpStatus.CREATED)
      ).body,
    );
    const card = OperatorSchema.parse(
      (await superadmin.get(`/operators/${fx.operator.tashkent}`)).body,
    );
    expect(card.regions.map((region) => region.id)).toContain(created.id);
  });

  it('a corrected phone keeps the link: the new number activates, a taken one is 409', async () => {
    const c = clients(ctx.app);
    const created = OperatorWithInvitationSchema.parse(
      (
        await superadmin
          .post('/operators', {
            full_name: 'Опечатка Номеровна',
            phone: '+998901000001',
            region_ids: [regions.tashkent],
          })
          .expect(HttpStatus.CREATED)
      ).body,
    );
    const taken = await patch(
      superadmin,
      { phone: '+998901234500' },
      created.operator.id,
    );
    expect(taken.status).toBe(HttpStatus.CONFLICT);
    expect(errorOf(taken.body).code).toBe(ErrorCode.OPERATOR_PHONE_TAKEN);

    await patch(
      superadmin,
      { phone: '90 100 00 02' },
      created.operator.id,
    ).expect(HttpStatus.OK);
    expect(
      await c.bot.activate({
        token: tokenOf(created.invitation.link),
        telegram_id: 777_000_222,
        phone: '+998901000002',
        language: 'ru',
      }),
    ).toMatchObject({ status: 'activated' });
  });
});
