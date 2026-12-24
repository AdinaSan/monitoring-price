import { Test } from '@nestjs/testing';
import { Locale } from '../../common/constants/locale.constants';
import {
  AccessEventType,
  BotOutboxType,
  LockReleaseReason,
  MarketStatus,
  UserRole,
  UserStatus,
} from '../../common/enums';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { DomainEventBus } from '../../common/events/domain-event-bus';
import { DomainEventType } from '../../common/events/domain-events';
import { FakeClock } from '../../common/testing/fake-clock';
import { Clock } from '../../common/time/clock';
import type { DbExecutor } from '../../database/database.types';
import { AccessJournalService } from '../access-journal/access-journal.service';
import { RegionScope } from '../access/region-scope';
import { AppSessionsService } from '../app-auth/app-sessions.service';
import { AuditAction } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import { InvitationsService } from '../invitations/invitations.service';
import { OperatorAccessService } from './operator-access.service';
import { OperatorChanges } from './operator-changes';
import { BotOutboxRepository } from '../bot-outbox/bot-outbox.repository';
import { OperatorUnlinkService } from './operator-unlink.service';
import { OperatorTaskLocksRepository } from './operator-task-locks.repository';
import { OperatorWaveTasksRepository } from './operator-wave-tasks.repository';
import {
  type OperatorRecord,
  OperatorsRepository,
} from './operators.repository';
import { OperatorsService } from './operators.service';

const OPERATOR_ID = 'operator-1';
const ACTOR = {
  actorId: 'manager-1',
  ip: '10.0.0.1',
  userAgent: 'jest',
  requestId: 'r-1',
};
const SCOPE = RegionScope.all();
const TX: DbExecutor | null = null;

function record(status: UserStatus): OperatorRecord {
  const now = new Date('2026-12-01T10:00:00Z');
  return {
    regionIds: ['region-1'],
    user: {
      id: OPERATOR_ID,
      createdAt: now,
      updatedAt: now,
      updatedBy: null,
      archivedAt: null,
      allRegions: false,
      role: UserRole.Operator,
      status,
      fullName: 'Дилноза Юсупова',
      phone: '+998901234567',
      telegramId: 123456789,
      telegramUsername: null,
      email: null,
      login: null,
      passwordHash: null,
      passwordChangedAt: null,
      locale: Locale.Uz,
      failedLoginCount: 0,
      loginLockedUntil: null,
      lastLoginAt: null,
      botBlockedAt: null,
    },
  };
}

async function setup(status: UserStatus) {
  const clock = new FakeClock();
  const current = { status };
  const mocks = {
    repository: {
      transaction: <T>(work: (tx: DbExecutor | null) => Promise<T>) => work(TX),
      update: jest.fn(() => Promise.resolve()),
    },
    operators: {
      require: jest.fn(() => Promise.resolve(record(current.status))),
      get: jest.fn(() => Promise.resolve({ id: OPERATOR_ID })),
    },
    invitations: {
      retireActive: jest.fn(() => Promise.resolve([{ id: 'inv-old' }])),
      issue: jest.fn(() =>
        Promise.resolve({
          invitation: { id: 'inv-new', expiresAt: clock.now() },
          link: 'https://t.me/korzinka_test_bot?start=abc',
          ttlHours: 72,
        }),
      ),
    },
    appSessions: { revokeAllForUser: jest.fn(() => Promise.resolve(2)) },
    locks: {
      releaseActive: jest.fn(() =>
        Promise.resolve({
          lockId: 'lock-1',
          taskId: 'task-1',
          waveId: 'wave-1',
          regionId: 'region-1',
        }),
      ),
    },
    waveTasks: {
      releaseUnfinished: jest.fn(() =>
        Promise.resolve([
          {
            id: 'task-1',
            waveId: 'wave-1',
            regionId: 'region-1',
            status: MarketStatus.NotStarted,
          },
        ]),
      ),
      reclaimPermanent: jest.fn(() => Promise.resolve([])),
    },
    journal: { record: jest.fn(() => Promise.resolve()) },
    audit: { record: jest.fn(() => Promise.resolve()) },
    events: { publish: jest.fn(() => Promise.resolve()) },
    outbox: { enqueue: jest.fn(() => Promise.resolve(1)) },
  };
  const moduleRef = await Test.createTestingModule({
    providers: [
      OperatorAccessService,
      OperatorUnlinkService,
      OperatorChanges,
      { provide: OperatorsRepository, useValue: mocks.repository },
      { provide: OperatorsService, useValue: mocks.operators },
      { provide: InvitationsService, useValue: mocks.invitations },
      { provide: AppSessionsService, useValue: mocks.appSessions },
      { provide: OperatorTaskLocksRepository, useValue: mocks.locks },
      { provide: OperatorWaveTasksRepository, useValue: mocks.waveTasks },
      { provide: AccessJournalService, useValue: mocks.journal },
      { provide: AuditService, useValue: mocks.audit },
      { provide: DomainEventBus, useValue: mocks.events },
      { provide: BotOutboxRepository, useValue: mocks.outbox },
      { provide: Clock, useValue: clock },
    ],
  }).compile();
  return {
    access: moduleRef.get(OperatorAccessService),
    unlink: moduleRef.get(OperatorUnlinkService),
    mocks,
    clock,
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

describe('OperatorAccessService and OperatorUnlinkService', () => {
  it('revoke closes access: status, sessions, invitation and the active store lock', async () => {
    const { unlink, mocks, clock } = await setup(UserStatus.Active);

    await unlink.revoke(OPERATOR_ID, SCOPE, ACTOR);

    expect(mocks.repository.update).toHaveBeenCalledWith(
      OPERATOR_ID,
      { status: UserStatus.Disabled, updatedBy: ACTOR.actorId },
      TX,
    );
    expect(mocks.appSessions.revokeAllForUser).toHaveBeenCalledWith(
      OPERATOR_ID,
      ACTOR.actorId,
      TX,
    );
    expect(mocks.invitations.retireActive).toHaveBeenCalledWith(
      OPERATOR_ID,
      ACTOR.actorId,
      TX,
    );
    expect(mocks.locks.releaseActive).toHaveBeenCalledWith(
      OPERATOR_ID,
      clock.now(),
      ACTOR.actorId,
      TX,
    );
    expect(mocks.journal.record).toHaveBeenCalledWith(
      {
        event: AccessEventType.AccessDisabled,
        userId: OPERATOR_ID,
        actorId: ACTOR.actorId,
        telegramId: 123456789,
        details: {
          sessions_revoked: 2,
          invitations_revoked: ['inv-old'],
          released_task_id: 'task-1',
          freed_tasks: 1,
        },
      },
      TX,
    );
    expect(mocks.audit.record).toHaveBeenCalledTimes(1);
    expect(mocks.outbox.enqueue).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          type: BotOutboxType.OperatorUnlinked,
          userId: OPERATOR_ID,
          telegramId: 123456789,
          language: Locale.Uz,
          payload: {},
        }),
      ],
      TX,
    );
    expect(mocks.events.publish).toHaveBeenCalledWith({
      type: DomainEventType.TaskReleased,
      taskId: 'task-1',
      waveId: 'wave-1',
      regionId: 'region-1',
      operatorId: OPERATOR_ID,
      reason: LockReleaseReason.OperatorDisabled,
      occurredAt: clock.now().toISOString(),
    });
    expect(mocks.events.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        type: DomainEventType.TaskChanged,
        taskId: 'task-1',
        status: MarketStatus.NotStarted,
      }),
    );
  });

  it('revoke is idempotent for an already disabled operator', async () => {
    const { unlink, mocks } = await setup(UserStatus.Disabled);

    await unlink.revoke(OPERATOR_ID, SCOPE, ACTOR);

    expect(mocks.repository.update).not.toHaveBeenCalled();
    expect(mocks.locks.releaseActive).not.toHaveBeenCalled();
    expect(mocks.outbox.enqueue).not.toHaveBeenCalled();
    expect(mocks.journal.record).not.toHaveBeenCalled();
    expect(mocks.audit.record).not.toHaveBeenCalled();
    expect(mocks.events.publish).not.toHaveBeenCalled();
  });

  it('restore unbinds Telegram and issues a fresh invitation', async () => {
    const { unlink, mocks } = await setup(UserStatus.Disabled);

    const result = await unlink.restore(OPERATOR_ID, SCOPE, ACTOR);

    expect(mocks.repository.update).toHaveBeenCalledWith(
      OPERATOR_ID,
      {
        status: UserStatus.Invited,
        telegramId: null,
        updatedBy: ACTOR.actorId,
      },
      TX,
    );
    expect(result.invitation).toMatchObject({
      id: 'inv-new',
      link: 'https://t.me/korzinka_test_bot?start=abc',
      ttl_hours: 72,
    });
    expect(mocks.journal.record).toHaveBeenCalledTimes(2);
    expect(mocks.audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: AuditAction.Enable }),
      TX,
    );
  });

  it.each([UserStatus.Invited, UserStatus.Active])(
    'restore refuses a %s operator with OPERATOR_STATE_CONFLICT',
    async (status) => {
      const { unlink, mocks } = await setup(status);

      expect(await errorCode(unlink.restore(OPERATOR_ID, SCOPE, ACTOR))).toBe(
        ErrorCode.OPERATOR_STATE_CONFLICT,
      );
      expect(mocks.invitations.issue).not.toHaveBeenCalled();
    },
  );

  it.each([UserStatus.Active, UserStatus.Disabled])(
    'reissue refuses a %s operator',
    async (status) => {
      const { access } = await setup(status);

      expect(await errorCode(access.reissue(OPERATOR_ID, SCOPE, ACTOR))).toBe(
        ErrorCode.OPERATOR_STATE_CONFLICT,
      );
    },
  );

  it('reissue retires the old link before issuing a new one', async () => {
    const { access, mocks } = await setup(UserStatus.Invited);

    await access.reissue(OPERATOR_ID, SCOPE, ACTOR);

    expect(mocks.invitations.retireActive).toHaveBeenCalledTimes(1);
    expect(mocks.invitations.issue).toHaveBeenCalledTimes(1);
    expect(mocks.journal.record).toHaveBeenCalledWith(
      expect.objectContaining({
        event: AccessEventType.InviteReissued,
        invitationId: 'inv-new',
        details: { previous_invitation_ids: ['inv-old'] },
      }),
      TX,
    );
  });
});
