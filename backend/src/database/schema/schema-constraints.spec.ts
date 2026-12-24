import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { MS_PER_HOUR } from '../../common/time/clock';
import {
  InvitationStatus,
  LockReleaseReason,
  SystemParameterType,
  UserRole,
} from '../../common/enums';
import {
  createCollectionFixture,
  type CollectionFixture,
} from '../testing/collection-fixtures';
import {
  createMigratedTestDatabase,
  type MigratedTestDatabase,
  PgErrorCode,
  rejectionCode,
} from '../testing/pglite-database';
import {
  cities,
  invitations,
  systemParameters,
  taskLocks,
  taskRows,
  users,
  waves,
} from './index';

const PGLITE_TIMEOUT_MS = 60_000;
const LOCK_TIMEOUT_MS = 180 * 60 * 1000;
const INVITE_TTL_MS = 72 * 60 * 60 * 1000;
const INVITE_PHONE = '+998907778899';

describe('schema constraints (PGlite)', () => {
  let database: MigratedTestDatabase;
  let fx: CollectionFixture;

  beforeAll(async () => {
    database = await createMigratedTestDatabase();
    fx = await createCollectionFixture(database.db);
  }, PGLITE_TIMEOUT_MS);

  afterAll(async () => {
    await database.close();
  });

  const lockValues = (taskId: string, operatorId: string) => ({
    taskId,
    lockedBy: operatorId,
    expiresAt: new Date(Date.now() + LOCK_TIMEOUT_MS),
  });

  describe('task_locks', () => {
    const [taskA, taskB] = [0, 1] as const;

    it('allows one active lock per task and per operator', async () => {
      const { db } = database;
      const [operator1, operator2] = fx.operatorIds;
      const [lock] = await db
        .insert(taskLocks)
        .values(lockValues(fx.taskIds[taskA], operator1))
        .returning();

      // Маркет+корзина в волне уже занят другим оператором.
      expect(
        await rejectionCode(
          db.insert(taskLocks).values(lockValues(fx.taskIds[taskA], operator2)),
        ),
      ).toBe(PgErrorCode.UniqueViolation);
      // Второй маркет, пока не освобождён первый.
      expect(
        await rejectionCode(
          db.insert(taskLocks).values(lockValues(fx.taskIds[taskB], operator1)),
        ),
      ).toBe(PgErrorCode.UniqueViolation);

      await db
        .update(taskLocks)
        .set({
          releasedAt: new Date(),
          releaseReason: LockReleaseReason.Released,
        })
        .where(eq(taskLocks.id, lock?.id ?? ''));

      expect(
        await rejectionCode(
          db.insert(taskLocks).values(lockValues(fx.taskIds[taskA], operator2)),
        ),
      ).toBeUndefined();
    });

    it('requires a release reason together with released_at', async () => {
      expect(
        await rejectionCode(
          database.db.insert(taskLocks).values({
            ...lockValues(fx.taskIds[taskB], fx.operatorIds[0]),
            releasedAt: new Date(),
          }),
        ),
      ).toBe(PgErrorCode.CheckViolation);
    });
  });

  it('enforces foreign keys', async () => {
    expect(
      await rejectionCode(
        database.db
          .insert(cities)
          .values({ regionId: randomUUID(), nameRu: 'Нет региона' }),
      ),
    ).toBe(PgErrorCode.ForeignKeyViolation);
  });

  it('keeps one row per task and SKU with version 1 by default', async () => {
    const { db } = database;
    const values = {
      taskId: fx.taskIds[0],
      basketItemId: fx.basketItemId,
      skuId: fx.skuId,
      storeId: fx.storeIds[0],
    };
    const [row] = await db.insert(taskRows).values(values).returning();

    expect(row?.version).toBe(1);
    expect(await rejectionCode(db.insert(taskRows).values(values))).toBe(
      PgErrorCode.UniqueViolation,
    );
  });

  it('rejects a bazaar range with min greater than max', async () => {
    expect(
      await rejectionCode(
        database.db.insert(taskRows).values({
          taskId: fx.taskIds[1],
          basketItemId: fx.basketItemId,
          skuId: fx.skuId,
          storeId: fx.storeIds[1],
          isBazaarRange: true,
          bazaarMinPrice: 9000,
          bazaarMaxPrice: 5000,
        }),
      ),
    ).toBe(PgErrorCode.CheckViolation);
  });

  it('keeps one wave per basket and start moment, several per ISO week (Q-61)', async () => {
    const [wave] = await database.db
      .select()
      .from(waves)
      .where(eq(waves.id, fx.waveId));
    if (!wave) {
      throw new Error('Fixture wave missing');
    }
    const duplicate = {
      basketId: wave.basketId,
      basketVersionId: wave.basketVersionId,
      isoYear: wave.isoYear,
      number: wave.number,
      startsAt: wave.startsAt,
      endsAt: wave.endsAt,
      weightsFrozenAt: wave.weightsFrozenAt,
    };

    expect(
      await rejectionCode(database.db.insert(waves).values(duplicate)),
    ).toBe(PgErrorCode.UniqueViolation);
    const sameWeekLater = {
      ...duplicate,
      startsAt: new Date(wave.startsAt.getTime() + MS_PER_HOUR),
    };
    expect(
      await rejectionCode(database.db.insert(waves).values(sameWeekLater)),
    ).toBeUndefined();
  });

  it('keeps one active invitation per phone', async () => {
    const { db } = database;
    const [operator] = await db
      .insert(users)
      .values({
        role: UserRole.Operator,
        fullName: 'Invited',
        phone: INVITE_PHONE,
      })
      .returning();
    const invite = (tokenHash: string) => ({
      userId: operator?.id ?? '',
      phone: INVITE_PHONE,
      tokenHash,
      expiresAt: new Date(Date.now() + INVITE_TTL_MS),
      createdBy: fx.operatorIds[0],
    });
    const [first] = await db
      .insert(invitations)
      .values(invite('hash-1'))
      .returning();

    expect(
      await rejectionCode(db.insert(invitations).values(invite('hash-2'))),
    ).toBe(PgErrorCode.UniqueViolation);

    await db
      .update(invitations)
      .set({ status: InvitationStatus.Revoked, revokedAt: new Date() })
      .where(eq(invitations.id, first?.id ?? ''));

    expect(
      await rejectionCode(db.insert(invitations).values(invite('hash-2'))),
    ).toBeUndefined();
  });

  it('accepts only E.164 phone numbers', async () => {
    expect(
      await rejectionCode(
        database.db.insert(users).values({
          role: UserRole.Operator,
          fullName: 'Bad phone',
          phone: '998901234567',
        }),
      ),
    ).toBe(PgErrorCode.CheckViolation);
  });

  it('checks the JSON type of a system parameter value', async () => {
    expect(
      await rejectionCode(
        database.db.insert(systemParameters).values({
          key: 'test_integer',
          valueType: SystemParameterType.Integer,
          value: 'thirty',
        }),
      ),
    ).toBe(PgErrorCode.CheckViolation);
  });
});
