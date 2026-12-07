import { z } from 'zod';
import { UserRole } from '../enums';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-code.enum';
import { FakeClock } from '../testing/fake-clock';
import { MS_PER_HOUR, MS_PER_MINUTE } from '../time/clock';
import { Test } from '@nestjs/testing';
import { Clock } from '../time/clock';
import { DRIZZLE } from '../../database/database.constants';
import { idempotencyKeys, users } from '../../database/schema';
import {
  createMigratedTestDatabase,
  type MigratedTestDatabase,
} from '../../database/testing/pglite-database';
import { IdempotencyRepository } from './idempotency.repository';
import {
  IdempotencyService,
  type IdempotentRequest,
} from './idempotency.service';
import { requestFingerprint } from './request-fingerprint';

const TIMEOUT_MS = 60_000;
const KEY = '5b0f8e1c-4a7d-4f62-9c1e-2d3b4a5c6d7e';
const ResultSchema = z.object({ value: z.int() });

async function codeOf(
  action: Promise<unknown>,
): Promise<ErrorCode | undefined> {
  try {
    await action;
    return undefined;
  } catch (error: unknown) {
    if (error instanceof DomainException) {
      return error.code;
    }
    throw error;
  }
}

describe('IdempotencyService (PGlite)', () => {
  let database: MigratedTestDatabase;
  let clock: FakeClock;
  let service: IdempotencyService;
  let request: IdempotentRequest;
  let runs: number;
  let published: number;

  const run = (body: unknown = { value: 1 }, key = KEY) =>
    service.execute({ ...request, key, body }, ResultSchema, () => {
      runs += 1;
      return Promise.resolve({
        response: { value: runs },
        afterCommit: () => {
          published += 1;
          return Promise.resolve();
        },
      });
    });

  beforeAll(async () => {
    database = await createMigratedTestDatabase();
    const [user] = await database.db
      .insert(users)
      .values({
        role: UserRole.Operator,
        fullName: 'Оператор',
        phone: '+998901234567',
      })
      .returning();
    clock = new FakeClock(new Date('2026-12-14T05:00:00Z'));
    const moduleRef = await Test.createTestingModule({
      providers: [
        { provide: DRIZZLE, useValue: database.db },
        { provide: Clock, useValue: clock },
        IdempotencyRepository,
        IdempotencyService,
      ],
    }).compile();
    service = moduleRef.get(IdempotencyService);
    request = {
      userId: user?.id ?? '',
      key: KEY,
      method: 'PATCH',
      path: '/app/rows/r1',
      body: {},
    };
  }, TIMEOUT_MS);

  beforeEach(async () => {
    await database.db.delete(idempotencyKeys);
    runs = 0;
    published = 0;
  });

  afterAll(async () => {
    await database.close();
  });

  it('replays the stored response without running the work or publishing again', async () => {
    expect(await run()).toEqual({ value: 1 });
    expect(await run()).toEqual({ value: 1 });
    expect({ runs, published }).toEqual({ runs: 1, published: 1 });
  });

  it('rejects the same key with another body as IDEMPOTENCY_KEY_REUSED', async () => {
    await run();
    expect(await codeOf(run({ value: 2 }))).toBe(
      ErrorCode.IDEMPOTENCY_KEY_REUSED,
    );
  });

  it('answers IDEMPOTENCY_REQUEST_IN_PROGRESS while the first request runs, then takes over an abandoned one', async () => {
    await database.db.insert(idempotencyKeys).values({
      userId: request.userId,
      key: KEY,
      requestMethod: 'PATCH',
      requestPath: request.path,
      requestHash: requestFingerprint('PATCH', request.path, { value: 1 }),
      createdAt: clock.now(),
      expiresAt: new Date(clock.now().getTime() + MS_PER_HOUR),
    });
    expect(await codeOf(run())).toBe(ErrorCode.IDEMPOTENCY_REQUEST_IN_PROGRESS);
    clock.advance(2 * MS_PER_MINUTE);
    expect(await run()).toEqual({ value: 1 });
  });

  it('does not keep failed attempts: the same key can be retried', async () => {
    const failing = service.execute(request, ResultSchema, () =>
      Promise.reject(new DomainException(ErrorCode.TASK_NOT_LOCKED_BY_YOU)),
    );
    expect(await codeOf(failing)).toBe(ErrorCode.TASK_NOT_LOCKED_BY_YOU);
    expect(await run({})).toEqual({ value: 1 });
  });

  it('executes again after the key expired', async () => {
    await run();
    clock.advance(8 * 24 * MS_PER_HOUR);
    expect(await run()).toEqual({ value: 2 });
    expect(await service.purgeExpired()).toBe(0);
  });
});
