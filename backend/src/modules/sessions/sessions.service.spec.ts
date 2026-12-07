import { Test } from '@nestjs/testing';
import { SESSION_TOUCH_INTERVAL_MS } from '../../common/constants/auth.constants';
import {
  SessionKind,
  SystemParameterKey,
  UserRole,
  UserStatus,
} from '../../common/enums';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { FakeClock } from '../../common/testing/fake-clock';
import { Clock, MS_PER_DAY, MS_PER_HOUR } from '../../common/time/clock';
import { AppConfigService } from '../../config/app-config.service';
import { AuditService } from '../audit/audit.service';
import { ParametersService } from '../parameters/parameters.service';
import { hashSessionToken } from './session-token';
import {
  type NewSession,
  type SessionRow,
  SessionsRepository,
} from './sessions.repository';
import { SessionsService } from './sessions.service';

const TTL_HOURS = 12;
const REMEMBER_DAYS = 30;
const MAX_DAYS = 45;
const META = { ip: '10.0.0.1', userAgent: 'jest', requestId: 'r-1' };

type StoredUser = {
  role: UserRole;
  status: UserStatus;
  archivedAt: Date | null;
};

async function setup() {
  const clock = new FakeClock();
  const rows = new Map<string, SessionRow>();
  const user: StoredUser = {
    role: UserRole.Manager,
    status: UserStatus.Active,
    archivedAt: null,
  };
  const repository = {
    insert: (session: NewSession): Promise<SessionRow> => {
      const row: SessionRow = {
        ...session,
        id: `s-${rows.size + 1}`,
        createdAt: clock.now(),
        kind: SessionKind.Admin,
        revokedAt: null,
        revokedBy: null,
      };
      rows.set(row.tokenHash, row);
      return Promise.resolve(row);
    },
    findLiveByTokenHash: (tokenHash: string) => {
      const session = rows.get(tokenHash);
      return Promise.resolve(session ? { session, user } : undefined);
    },
    touch: jest.fn((id: string, lastSeenAt: Date, expiresAt: Date) => {
      for (const row of rows.values()) {
        if (row.id === id) {
          Object.assign(row, { lastSeenAt, expiresAt });
        }
      }
      return Promise.resolve();
    }),
  };
  const parameters = {
    getInteger: (key: SystemParameterKey) =>
      Promise.resolve(
        key === SystemParameterKey.AdminSessionTtlHours
          ? TTL_HOURS
          : REMEMBER_DAYS,
      ),
  };
  const moduleRef = await Test.createTestingModule({
    providers: [
      SessionsService,
      { provide: SessionsRepository, useValue: repository },
      { provide: ParametersService, useValue: parameters },
      { provide: AuditService, useValue: { record: jest.fn() } },
      { provide: Clock, useValue: clock },
      {
        provide: AppConfigService,
        useValue: {
          get: (key: string) =>
            key === 'ADMIN_SESSION_MAX_DAYS' ? MAX_DAYS : 0,
        },
      },
    ],
  }).compile();
  return {
    service: moduleRef.get(SessionsService),
    clock,
    rows,
    user,
    repository,
  };
}

async function errorCode(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
    return undefined;
  } catch (error: unknown) {
    return error instanceof Error && 'code' in error ? error.code : error;
  }
}

describe('SessionsService', () => {
  it('stores only the token hash and applies TTLs from parameters', async () => {
    const { service, clock, rows } = await setup();
    const short = await service.create('u-1', false, META);
    const long = await service.create('u-1', true, META);

    expect(rows.has(short.token)).toBe(false);
    expect(rows.has(hashSessionToken(short.token))).toBe(true);
    expect(short.expiresAt.getTime() - clock.now().getTime()).toBe(
      TTL_HOURS * MS_PER_HOUR,
    );
    expect(long.expiresAt.getTime() - clock.now().getTime()).toBe(
      REMEMBER_DAYS * MS_PER_DAY,
    );
  });

  it('rejects unknown tokens with UNAUTHORIZED and expired ones with SESSION_EXPIRED', async () => {
    const { service, clock } = await setup();
    const created = await service.create('u-1', false, META);

    await expect(errorCode(service.authenticate('nope'))).resolves.toBe(
      ErrorCode.UNAUTHORIZED,
    );
    clock.advance(TTL_HOURS * MS_PER_HOUR);
    await expect(errorCode(service.authenticate(created.token))).resolves.toBe(
      ErrorCode.SESSION_EXPIRED,
    );
  });

  it('slides the idle expiry on activity, at most once per touch interval', async () => {
    const { service, clock, repository } = await setup();
    const created = await service.create('u-1', false, META);

    clock.advance(SESSION_TOUCH_INTERVAL_MS - 1);
    expect((await service.authenticate(created.token)).renewedUntil).toBeNull();
    expect(repository.touch).not.toHaveBeenCalled();

    clock.advance(TTL_HOURS * MS_PER_HOUR - SESSION_TOUCH_INTERVAL_MS);
    const renewed = await service.authenticate(created.token);
    expect(renewed.renewedUntil?.getTime()).toBe(
      clock.now().getTime() + TTL_HOURS * MS_PER_HOUR,
    );

    clock.advance(TTL_HOURS * MS_PER_HOUR - 1);
    await expect(service.authenticate(created.token)).resolves.toMatchObject({
      userId: 'u-1',
    });
  });

  it('rejects sessions of disabled users and of users without an office role', async () => {
    const { service, user } = await setup();
    const created = await service.create('u-1', false, META);

    user.status = UserStatus.Disabled;
    await expect(errorCode(service.authenticate(created.token))).resolves.toBe(
      ErrorCode.UNAUTHORIZED,
    );
    user.status = UserStatus.Active;
    user.role = UserRole.Operator;
    await expect(errorCode(service.authenticate(created.token))).resolves.toBe(
      ErrorCode.UNAUTHORIZED,
    );
  });

  it('never slides past the absolute limit from sign-in (BE-6.02)', async () => {
    const { service, clock } = await setup();
    const signedInAt = clock.now().getTime();
    const created = await service.create('u-1', true, META);
    const limit = signedInAt + MAX_DAYS * MS_PER_DAY;

    // Активен каждый день: срок скользит, но не дальше предела.
    for (let day = 0; day < MAX_DAYS - 1; day += 1) {
      clock.advance(MS_PER_DAY);
      const session = await service.authenticate(created.token);
      expect(session.renewedUntil?.getTime() ?? 0).toBeLessThanOrEqual(limit);
    }
    clock.advance(2 * MS_PER_DAY);
    await expect(errorCode(service.authenticate(created.token))).resolves.toBe(
      ErrorCode.SESSION_EXPIRED,
    );
  });
});
