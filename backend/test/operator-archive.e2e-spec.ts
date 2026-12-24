import { HttpStatus } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import {
  AssignmentKind,
  MarketStatus,
  UserRole,
  UserStatus,
} from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { tasks, users } from '../src/database/schema';
import { AppTaskListSchema } from '../src/modules/app-tasks/dto/app-task.dto';
import { AppSessionSchema } from '../src/modules/app-auth/dto/app-auth.dto';
import { OperatorWithInvitationSchema } from '../src/modules/operators/dto/operator.dto';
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

const PHONE = '+998907772233';
const NEW_PHONE = '+998907772244';
const OTHER_PHONE = '+998907772255';
const TELEGRAM_ID = 700_000_001;
const OTHER_TELEGRAM_ID = 700_000_002;

/**
 * Жизнь оператора: добавили → работает → убрали в архив → добавили снова с тем же номером.
 * Удаления нет: повторное добавление возвращает ту же запись, а маркеты не зависают.
 */
describe('Operator archive and return (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let superadmin: AdminClient;
  let manager: AdminClient;
  let c: ReturnType<typeof clients>;
  let fx: AssignmentsFixture;
  let regions: { tashkent: string; samarkand: string };
  let operatorId: string;

  const add = (client: AdminClient, body: object) =>
    client.post('/operators', {
      full_name: 'Азиз Каримов',
      phone: PHONE,
      region_ids: [regions.tashkent],
      ...body,
    });
  const added = async (body: object = {}, client = superadmin) =>
    OperatorWithInvitationSchema.parse(
      (await add(client, body).expect(HttpStatus.CREATED)).body,
    );
  const activate = (link: string, phone: string, telegramId: number) =>
    c.bot.activate({
      token: tokenOf(link),
      telegram_id: telegramId,
      phone,
      language: 'ru',
    });
  const signIn = async (telegramId: number) =>
    AppSessionSchema.parse(
      (await c.app.login(c.initData(telegramId, ctx.clock.now()))).body,
    ).token;
  const taskOf = async (storeId: string) => {
    const [row] = await ctx.database.db
      .select()
      .from(tasks)
      .where(eq(tasks.storeId, storeId));
    if (row === undefined) throw new Error('Task is missing');
    return row;
  };
  const archive = (id: string) =>
    superadmin.post(`/operators/${id}/revoke`).expect(HttpStatus.OK);

  beforeAll(async () => {
    ctx = await createDbTestApp();
    fx = await seedAssignmentsFixture(ctx);
    ({ regions } = ctx.fixtures);
    c = clients(ctx.app);
    superadmin = adminClient(
      ctx.app,
      await loginAs(ctx.app, LOGINS.superadmin),
    );
    manager = adminClient(ctx.app, await loginAs(ctx.app, LOGINS.manager));

    const created = await added();
    operatorId = created.operator.id;
    await activate(created.invitation.link, PHONE, TELEGRAM_ID);
    for (const storeId of [fx.store.tk1, fx.store.tk2]) {
      await superadmin
        .put(`/assignments/stores/${storeId}`, { operator_id: operatorId })
        .expect(HttpStatus.OK);
    }
    await superadmin
      .post(`/baskets/${fx.basketId}/waves/generate`)
      .expect(HttpStatus.OK);
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('a working operator with this number: 409 names the person', async () => {
    const taken = await add(superadmin, { restore_archived: true });
    expect(taken.status).toBe(HttpStatus.CONFLICT);
    expect(errorOf(taken.body)).toMatchObject({
      code: ErrorCode.OPERATOR_PHONE_TAKEN,
      details: {
        field: 'phone',
        reason: 'operator',
        operator: { id: operatorId, full_name: 'Азиз Каримов' },
      },
    });
  });

  it('archiving frees unfinished stores so that others can finish them', async () => {
    await ctx.database.db
      .update(tasks)
      .set({ status: MarketStatus.Rework })
      .where(eq(tasks.storeId, fx.store.tk2));

    await archive(operatorId);

    const free = { operatorId: null, assignmentKind: null };
    expect(await taskOf(fx.store.tk1)).toMatchObject({
      ...free,
      status: MarketStatus.NotStarted,
    });
    expect(await taskOf(fx.store.tk2)).toMatchObject({
      ...free,
      status: MarketStatus.Rework,
    });
  });

  it('a freed store in rework goes to another operator: assigned by the office or picked freely', async () => {
    const other = await added({ phone: OTHER_PHONE, full_name: 'Другой' });
    await activate(other.invitation.link, OTHER_PHONE, OTHER_TELEGRAM_ID);
    const token = await signIn(OTHER_TELEGRAM_ID);
    const listed = async () =>
      AppTaskListSchema.parse((await c.app.get('/tasks', token)).body);
    expect((await listed()).free).toEqual([]);

    await superadmin
      .patch('/params/free_store_choice_enabled', { value: true })
      .expect(HttpStatus.OK);
    expect((await listed()).free.map((task) => task.store.id).sort()).toEqual(
      [fx.store.tk1, fx.store.tk2].sort(),
    );

    const { id } = await taskOf(fx.store.tk2);
    const assign = () =>
      manager.put(`/assignments/tasks/${id}`, {
        operator_id: other.operator.id,
      });
    await assign().expect(HttpStatus.OK);
    expect((await listed()).assigned.map((task) => task.store.id)).toEqual([
      fx.store.tk2,
    ]);
    // Назначенный маркет в доработке уже нельзя отобрать.
    expect((await manager.delete(`/assignments/tasks/${id}`)).status).toBe(
      HttpStatus.CONFLICT,
    );
  });

  it('adding the archived number asks first: 409 archived_operator', async () => {
    for (const client of [superadmin, manager]) {
      const taken = await add(client, {});
      expect(taken.status).toBe(HttpStatus.CONFLICT);
      expect(errorOf(taken.body).details).toEqual({
        field: 'phone',
        reason: 'archived_operator',
        operator: { id: operatorId, full_name: 'Азиз Каримов' },
      });
    }
  });

  it('restore_archived returns the same record with the new name, regions and link', async () => {
    const back = await added(
      { restore_archived: true, full_name: 'Азиз Каримов (вернулся)' },
      manager,
    );

    expect(back.operator).toMatchObject({
      id: operatorId,
      full_name: 'Азиз Каримов (вернулся)',
      status: UserStatus.Invited,
      telegram_id: null,
    });
    expect(await taskOf(fx.store.tk1)).toMatchObject({
      operatorId,
      assignmentKind: AssignmentKind.Permanent,
    });
    expect((await taskOf(fx.store.tk2)).operatorId).not.toBe(operatorId);
    expect(
      await activate(back.invitation.link, PHONE, TELEGRAM_ID),
    ).toMatchObject({ status: 'activated' });
    expect(await signIn(TELEGRAM_ID)).toEqual(expect.any(String));
  });

  it('same person, new phone number: a new record takes over the Telegram account', async () => {
    await archive(operatorId);
    const fresh = await added({ phone: NEW_PHONE, restore_archived: true });
    expect(fresh.operator.id).not.toBe(operatorId);

    expect(
      await activate(fresh.invitation.link, NEW_PHONE, TELEGRAM_ID),
    ).toMatchObject({ status: 'activated' });

    const [old] = await ctx.database.db
      .select()
      .from(users)
      .where(eq(users.id, operatorId));
    expect(old).toMatchObject({
      status: UserStatus.Disabled,
      telegramId: null,
    });
  });

  it('a foreign archived operator and office staff are not disclosed or returned', async () => {
    await archive(fx.operator.samarkand);
    const foreign = await add(manager, {
      phone: '+998901234500',
      restore_archived: true,
    });
    expect(foreign.status).toBe(HttpStatus.CONFLICT);
    expect(errorOf(foreign.body).details).toEqual({
      field: 'phone',
      reason: 'other_region',
    });

    await ctx.database.db.insert(users).values({
      role: UserRole.Manager,
      fullName: 'Сотрудник с телефоном',
      login: 'staff.with.phone',
      email: 'staff.with.phone@example.com',
      phone: '+998901234999',
    });
    const staff = await add(superadmin, { phone: '+998901234999' });
    expect(errorOf(staff.body).details).toEqual({
      field: 'phone',
      reason: 'staff',
    });
  });

  it('a manager returning an operator of several regions keeps the foreign one', async () => {
    const phone = '+998907772266';
    const both = await added({
      phone,
      region_ids: [regions.tashkent, regions.samarkand],
    });
    await archive(both.operator.id);

    const back = await added({ phone, restore_archived: true }, manager);

    expect(back.operator.id).toBe(both.operator.id);
    expect(back.operator.regions.map((region) => region.id).sort()).toEqual(
      [regions.tashkent, regions.samarkand].sort(),
    );
  });
});
