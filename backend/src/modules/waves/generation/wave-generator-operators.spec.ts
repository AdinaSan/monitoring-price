import { and, eq, isNull } from 'drizzle-orm';
import { AssignmentKind, UserRole, UserStatus } from '../../../common/enums';
import {
  type DomainEvent,
  DomainEventType,
} from '../../../common/events/domain-events';
import {
  basketOperators,
  storeAssignments,
  tasks,
  userRegions,
  users,
} from '../../../database/schema';
import {
  createWavesEngine,
  ENGINE_TEST_TIMEOUT_MS,
  type WavesEngine,
} from '../testing/waves-engine.testing';

const MONDAY_0005 = new Date('2026-12-07T00:05:00+05:00');

describe('Basket operators in a new wave (PGlite)', () => {
  let engine: WavesEngine;
  let newcomer: string;

  beforeAll(async () => {
    engine = await createWavesEngine(MONDAY_0005);
    const { db } = engine.database;
    const { fixture } = engine;
    const [operator] = await db
      .insert(users)
      .values({
        role: UserRole.Operator,
        status: UserStatus.Active,
        fullName: 'Basket operator',
        phone: '+998901000009',
      })
      .returning();
    newcomer = operator?.id ?? '';
    await db.insert(userRegions).values({
      userId: newcomer,
      regionId: fixture.regionIds.tashkent,
    });
    // Самарканд остаётся без закреплённого оператора: у корзины там никого нет.
    await db
      .update(storeAssignments)
      .set({ archivedAt: MONDAY_0005 })
      .where(
        and(
          eq(storeAssignments.storeId, fixture.storeIds.makroSamarkand),
          isNull(storeAssignments.archivedAt),
        ),
      );
    await db.insert(basketOperators).values([
      { basketId: fixture.basketId, operatorId: newcomer },
      {
        basketId: fixture.basketId,
        operatorId: fixture.operatorIds.disabled,
      },
    ]);
  }, ENGINE_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await engine.database.close();
  });

  it('gives them the stores without a pinned operator in their regions', async () => {
    const { fixture } = engine;
    const events: DomainEvent[] = [];
    const off = engine.events.subscribe((event) => {
      events.push(event);
    });
    await engine.tick.run();
    off();

    const byStore = new Map(
      (await engine.database.db.select().from(tasks)).map((task) => [
        task.storeId,
        task,
      ]),
    );
    // Закреплённый за маркетом оператор важнее операторов корзины.
    expect(byStore.get(fixture.storeIds.makroChilanzar)).toMatchObject({
      operatorId: fixture.operatorIds.tashkent,
      assignmentKind: AssignmentKind.Permanent,
    });
    expect(byStore.get(fixture.storeIds.havasYunusabad)).toMatchObject({
      operatorId: newcomer,
      assignmentKind: AssignmentKind.Basket,
    });
    // В регионе нет операторов корзины — маркет свободен.
    expect(byStore.get(fixture.storeIds.makroSamarkand)).toMatchObject({
      operatorId: null,
      assignmentKind: null,
    });
    expect(events).toContainEqual(
      expect.objectContaining({
        type: DomainEventType.TasksAssigned,
        operatorId: newcomer,
        taskIds: [byStore.get(fixture.storeIds.havasYunusabad)?.id],
      }),
    );
  });
});
