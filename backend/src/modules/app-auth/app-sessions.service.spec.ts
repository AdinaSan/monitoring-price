import { Test } from '@nestjs/testing';
import { UserRole, UserStatus } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { hashOpaqueToken } from '../../common/security/opaque-token';
import { FakeClock } from '../../common/testing/fake-clock';
import { Clock, MS_PER_HOUR } from '../../common/time/clock';
import { ParametersService } from '../parameters/parameters.service';
import {
  type NewAppSession,
  AppSessionsRepository,
} from './app-sessions.repository';
import {
  APP_SESSION_TOKEN_PREFIX,
  AppSessionsService,
} from './app-sessions.service';
import { OperatorContactService } from './operator-contact.service';

const TTL_HOURS = 12;
const META = { ip: '10.0.0.1', userAgent: 'jest', requestId: 'r-1' };
const CONTACT = { name: 'Малика Турсунова', phone: '+998901234567' };

interface StoredSession {
  session: { id: string; expiresAt: Date; revokedAt: Date | null };
  user: {
    id: string;
    role: UserRole;
    status: UserStatus;
    archivedAt: Date | null;
  };
}

async function setup() {
  const clock = new FakeClock();
  const rows = new Map<string, StoredSession>();
  const user = {
    id: 'operator-1',
    role: UserRole.Operator,
    status: UserStatus.Active,
    archivedAt: null,
  };
  const repository = {
    insert: (session: NewAppSession) => {
      const stored: StoredSession = {
        session: {
          id: `s-${rows.size + 1}`,
          expiresAt: session.expiresAt,
          revokedAt: null,
        },
        user,
      };
      rows.set(session.tokenHash, stored);
      return Promise.resolve({ id: stored.session.id });
    },
    findByTokenHash: (hash: string) => Promise.resolve(rows.get(hash)),
  };
  const moduleRef = await Test.createTestingModule({
    providers: [
      AppSessionsService,
      { provide: AppSessionsRepository, useValue: repository },
      {
        provide: ParametersService,
        useValue: { getInteger: () => Promise.resolve(TTL_HOURS) },
      },
      {
        provide: OperatorContactService,
        useValue: {
          revokedError: () =>
            Promise.resolve(
              new DomainException(ErrorCode.OPERATOR_REVOKED, {
                contact: CONTACT,
              }),
            ),
        },
      },
      { provide: Clock, useValue: clock },
    ],
  }).compile();
  return { service: moduleRef.get(AppSessionsService), clock, rows, user };
}

async function caught(promise: Promise<unknown>): Promise<DomainException> {
  try {
    await promise;
  } catch (error: unknown) {
    if (error instanceof DomainException) {
      return error;
    }
    throw error;
  }
  throw new Error('Expected DomainException');
}

describe('AppSessionsService', () => {
  it('issues a prefixed token, stores only its hash and applies the TTL parameter', async () => {
    const { service, clock, rows } = await setup();

    const created = await service.create('operator-1', META);

    expect(created.token.startsWith(APP_SESSION_TOKEN_PREFIX)).toBe(true);
    expect(rows.has(created.token)).toBe(false);
    expect(rows.has(hashOpaqueToken(created.token))).toBe(true);
    expect(created.expiresAt.getTime() - clock.now().getTime()).toBe(
      TTL_HOURS * MS_PER_HOUR,
    );
    await expect(service.authenticate(created.token)).resolves.toEqual({
      operatorId: 'operator-1',
      sessionId: 's-1',
    });
  });

  it('rejects unknown tokens and expired sessions', async () => {
    const { service, clock } = await setup();
    const { token } = await service.create('operator-1', META);

    expect((await caught(service.authenticate('pm_app_unknown'))).code).toBe(
      ErrorCode.UNAUTHORIZED,
    );
    clock.advance(TTL_HOURS * MS_PER_HOUR);
    expect((await caught(service.authenticate(token))).code).toBe(
      ErrorCode.SESSION_EXPIRED,
    );
  });

  it('answers OPERATOR_REVOKED with a contact once the office disabled the operator, even for a killed session', async () => {
    const { service, rows, user } = await setup();
    const { token } = await service.create('operator-1', META);
    user.status = UserStatus.Disabled;
    for (const row of rows.values()) {
      row.session.revokedAt = new Date();
    }

    const error = await caught(service.authenticate(token));

    expect(error.code).toBe(ErrorCode.OPERATOR_REVOKED);
    expect(error.details).toEqual({ contact: CONTACT });
  });

  it('rejects a revoked session of an active operator and non-operators', async () => {
    const { service, rows, user } = await setup();
    const { token } = await service.create('operator-1', META);
    for (const row of rows.values()) {
      row.session.revokedAt = new Date();
    }
    expect((await caught(service.authenticate(token))).code).toBe(
      ErrorCode.UNAUTHORIZED,
    );

    const second = await service.create('operator-1', META);
    user.role = UserRole.Manager;
    expect((await caught(service.authenticate(second.token))).code).toBe(
      ErrorCode.UNAUTHORIZED,
    );
  });
});
