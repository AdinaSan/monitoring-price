import { HttpStatus } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { MarketStatus } from '../src/common/enums';
import { ErrorCode } from '../src/common/errors/error-code.enum';
import { botOutbox, tasks, users } from '../src/database/schema';
import {
  StoreAssignmentChangeSchema,
  StoreAssignmentPageSchema,
  TaskAssignmentSchema,
} from '../src/modules/assignments/dto/assignment.dto';
import {
  CloseWaveResultSchema,
  GenerateWaveResultSchema,
} from '../src/modules/waves/dto/wave-actions.dto';
import { WaveTaskPageSchema } from '../src/modules/waves/dto/wave-task.dto';
import { WaveDetailSchema } from '../src/modules/waves/dto/wave.dto';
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
import { errorOf } from './utils/operator-access';

describe('Assignments, wave visibility and early close (e2e, PGlite)', () => {
  let ctx: DbTestApp;
  let superadmin: AdminClient;
  let manager: AdminClient;
  let basketId: string;
  let waveId: string;
  let store: AssignmentsFixture['store'];
  let operator: AssignmentsFixture['operator'];
  const taskOf = async (storeId: string) => {
    const [row] = await ctx.database.db
      .select()
      .from(tasks)
      .where(eq(tasks.storeId, storeId));
    return row?.id ?? '';
  };

  beforeAll(async () => {
    ctx = await createDbTestApp();
    ({ basketId, store, operator } = await seedAssignmentsFixture(ctx));
    superadmin = adminClient(
      ctx.app,
      await loginAs(ctx.app, LOGINS.superadmin),
    );
    manager = adminClient(ctx.app, await loginAs(ctx.app, LOGINS.manager));
  }, DB_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await ctx.close();
  });

  it('assigns permanent operators within the region rules', async () => {
    const tk = await manager.put(`/assignments/stores/${store.tk1}`, {
      operator_id: operator.tashkent,
    });
    expect(
      StoreAssignmentChangeSchema.parse(tk.body).assignment?.operator.id,
    ).toBe(operator.tashkent);
    const foreign = await manager.put(`/assignments/stores/${store.sa1}`, {
      operator_id: operator.samarkand,
    });
    expect(foreign.status).toBe(HttpStatus.FORBIDDEN);
    const mismatch = await superadmin.put(`/assignments/stores/${store.sa1}`, {
      operator_id: operator.tashkent,
    });
    expect(mismatch.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(errorOf(mismatch.body)).toMatchObject({
      code: ErrorCode.ASSIGNMENT_OPERATOR_NOT_ELIGIBLE,
      details: { reason: 'region_mismatch' },
    });
    expect(
      (
        await superadmin.put(`/assignments/stores/${store.sa1}`, {
          operator_id: operator.samarkand,
        })
      ).status,
    ).toBe(HttpStatus.OK);
    const visible = StoreAssignmentPageSchema.parse(
      (await manager.get('/assignments')).body,
    );
    expect(visible.items.map((item) => item.store.id)).toEqual([store.tk1]);
  });

  it('applies permanent assignments to the generated wave; managers see their regions only', async () => {
    const generated = GenerateWaveResultSchema.parse(
      (await superadmin.post(`/baskets/${basketId}/waves/generate`)).body,
    );
    waveId = generated.wave.id;
    expect(generated).toMatchObject({
      created: true,
      wave: { counts: { total: 3 } },
    });
    const all = WaveTaskPageSchema.parse(
      (await superadmin.get(`/waves/${waveId}/tasks`)).body,
    );
    const byStore = new Map(all.items.map((task) => [task.store.id, task]));
    expect(byStore.get(store.tk1)).toMatchObject({
      operator: { id: operator.tashkent },
      assignment_kind: 'permanent',
    });
    expect(byStore.get(store.sa1)).toMatchObject({
      operator: { id: operator.samarkand },
      assignment_kind: 'permanent',
    });
    expect(byStore.get(store.tk2)).toMatchObject({
      operator: null,
      assignment_kind: null,
    });

    const managerWave = WaveDetailSchema.parse(
      (await manager.get(`/waves/${waveId}`)).body,
    );
    expect(managerWave.counts.total).toBe(2);
    const managerTasks = WaveTaskPageSchema.parse(
      (await manager.get(`/waves/${waveId}/tasks?unassigned=true`)).body,
    );
    expect(managerTasks.items.map((task) => task.store.id)).toEqual([
      store.tk2,
    ]);
  });

  it('assigning a store in a running wave notifies the operator in Telegram once', async () => {
    const { db } = ctx.database;
    await db
      .update(users)
      .set({ telegramId: 900_100 })
      .where(eq(users.id, operator.tashkent));
    const messages = async () =>
      (
        await db
          .select({ payload: botOutbox.payload })
          .from(botOutbox)
          .where(eq(botOutbox.userId, operator.tashkent))
      ).map((row) => row.payload);
    const before = (await messages()).length;
    const path = `/assignments/tasks/${await taskOf(store.tk2)}`;
    const body = { operator_id: operator.tashkent };
    for (let repeat = 0; repeat < 2; repeat++) {
      expect((await manager.put(path, body)).status).toBe(HttpStatus.OK);
    }
    const sent = await messages();
    expect(sent).toHaveLength(before + 1);
    expect(JSON.stringify(sent.at(-1))).toContain('Makro TK 2');
    expect((await manager.delete(path)).status).toBe(HttpStatus.OK);
    expect(await messages()).toHaveLength(before + 1);
  });

  it('one-time assignment overrides the permanent one for this wave only', async () => {
    const assigned = await manager.put(
      `/assignments/tasks/${await taskOf(store.tk2)}`,
      { operator_id: operator.tashkent },
    );
    expect(TaskAssignmentSchema.parse(assigned.body)).toMatchObject({
      assignment_kind: 'one_time',
    });
    const unassigned = await manager.delete(
      `/assignments/tasks/${await taskOf(store.tk1)}`,
    );
    expect(TaskAssignmentSchema.parse(unassigned.body)).toMatchObject({
      operator: null,
      assignment_kind: null,
    });
    const foreign = await manager.put(
      `/assignments/tasks/${await taskOf(store.sa1)}`,
      { operator_id: operator.tashkent },
    );
    expect(foreign.status).toBe(HttpStatus.FORBIDDEN);

    const reassigned = await superadmin.put(
      `/assignments/stores/${store.tk2}`,
      {
        operator_id: operator.tashkent,
        apply_to_active_waves: true,
      },
    );
    expect(
      StoreAssignmentChangeSchema.parse(reassigned.body).applied_to_tasks,
    ).toBe(0);

    await ctx.database.db
      .update(tasks)
      .set({ status: MarketStatus.InProgress })
      .where(eq(tasks.storeId, store.tk2));
    const busy = await manager.delete(
      `/assignments/tasks/${await taskOf(store.tk2)}`,
    );
    expect(errorOf(busy.body)).toMatchObject({
      code: ErrorCode.TASK_ASSIGNMENT_CONFLICT,
      details: { status: 'in_progress' },
    });
  });

  it('early close: a manager cannot close a wave with other regions; superadmin can', async () => {
    expect((await manager.post(`/waves/${waveId}/close`)).status).toBe(
      HttpStatus.FORBIDDEN,
    );
    const closed = await superadmin.post(`/waves/${waveId}/close`);
    expect(closed.status).toBe(HttpStatus.OK);
    expect(CloseWaveResultSchema.parse(closed.body)).toMatchObject({
      not_collected: 2,
      auto_finished: 1,
      wave: {
        status: 'closed',
        close_reason: 'manual',
        closed_by: { id: ctx.fixtures.users.superadmin },
        unapproved: 3,
      },
    });
    const late = await superadmin.put(
      `/assignments/tasks/${await taskOf(store.tk1)}`,
      { operator_id: operator.tashkent },
    );
    expect(errorOf(late.body).code).toBe(ErrorCode.WAVE_CLOSED);
  });
});
