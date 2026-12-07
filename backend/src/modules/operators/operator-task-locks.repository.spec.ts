import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import { LockReleaseReason } from '../../common/enums';
import { MS_PER_HOUR } from '../../common/time/clock';
import { DRIZZLE } from '../../database/database.constants';
import { taskLocks } from '../../database/schema';
import {
  type CollectionFixture,
  createCollectionFixture,
} from '../../database/testing/collection-fixtures';
import {
  createMigratedTestDatabase,
  type MigratedTestDatabase,
} from '../../database/testing/pglite-database';
import { OperatorTaskLocksRepository } from './operator-task-locks.repository';

const DB_TIMEOUT_MS = 60_000;
const NOW = new Date('2026-11-03T10:00:00Z');

describe('OperatorTaskLocksRepository (PGlite)', () => {
  let database: MigratedTestDatabase;
  let fx: CollectionFixture;
  let repository: OperatorTaskLocksRepository;

  beforeAll(async () => {
    database = await createMigratedTestDatabase();
    fx = await createCollectionFixture(database.db);
    const moduleRef = await Test.createTestingModule({
      providers: [
        OperatorTaskLocksRepository,
        { provide: DRIZZLE, useValue: database.db },
      ],
    }).compile();
    repository = moduleRef.get(OperatorTaskLocksRepository);
  }, DB_TIMEOUT_MS);

  afterAll(async () => {
    await database.close();
  });

  it('releases the operator’s active lock with operator_disabled and keeps the row', async () => {
    const [operator, other] = fx.operatorIds;
    const [task] = fx.taskIds;
    await database.db.insert(taskLocks).values({
      taskId: task,
      lockedBy: operator,
      lockedAt: NOW,
      lastActivityAt: NOW,
      expiresAt: new Date(NOW.getTime() + MS_PER_HOUR),
    });

    const released = await repository.releaseActive(operator, NOW, other);

    expect(released).toMatchObject({
      taskId: task,
      waveId: fx.waveId,
      regionId: fx.regionId,
    });
    const rows = await database.db
      .select()
      .from(taskLocks)
      .where(eq(taskLocks.lockedBy, operator));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      releasedAt: NOW,
      releaseReason: LockReleaseReason.OperatorDisabled,
      releasedBy: other,
    });
  });

  it('returns null when the operator holds no lock', async () => {
    const [, other] = fx.operatorIds;

    expect(await repository.releaseActive(other, NOW, other)).toBeNull();
  });
});
