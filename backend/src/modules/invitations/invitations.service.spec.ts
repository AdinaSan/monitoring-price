import { Test } from '@nestjs/testing';
import { InvitationStatus } from '../../common/enums';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { hashOpaqueToken } from '../../common/security/opaque-token';
import { FakeClock } from '../../common/testing/fake-clock';
import { Clock, MS_PER_HOUR } from '../../common/time/clock';
import { AppConfigService } from '../../config/app-config.service';
import { ParametersService } from '../parameters/parameters.service';
import { buildInvitationLink } from './invitation-link';
import {
  type InvitationRetirement,
  type NewInvitationRow,
  InvitationsRepository,
} from './invitations.repository';
import {
  effectiveInvitationStatus,
  InvitationsService,
} from './invitations.service';

const TTL_HOURS = 72;
const BOT = 'korzinka_test_bot';
const START_PATTERN =
  /^https:\/\/t\.me\/korzinka_test_bot\?start=([\w-]{1,64})$/;

async function setup(botUsername: string | null = BOT) {
  const clock = new FakeClock();
  const inserted: NewInvitationRow[] = [];
  const retired: { id: string; retirement: InvitationRetirement }[] = [];
  const active = [
    {
      id: 'live',
      expiresAt: new Date(clock.now().getTime() + MS_PER_HOUR),
      status: InvitationStatus.Active,
    },
    {
      id: 'stale',
      expiresAt: new Date(clock.now().getTime() - 1),
      status: InvitationStatus.Active,
    },
  ];
  const repository = {
    insert: (row: NewInvitationRow) => {
      inserted.push(row);
      return Promise.resolve({ ...row, id: 'inv-1' });
    },
    lockActiveForUser: () => Promise.resolve(active),
    retire: (id: string, retirement: InvitationRetirement) => {
      retired.push({ id, retirement });
      return Promise.resolve();
    },
  };
  const moduleRef = await Test.createTestingModule({
    providers: [
      InvitationsService,
      { provide: InvitationsRepository, useValue: repository },
      {
        provide: ParametersService,
        useValue: { getInteger: () => Promise.resolve(TTL_HOURS) },
      },
      {
        provide: AppConfigService,
        useValue: { get: () => botUsername ?? undefined },
      },
      { provide: Clock, useValue: clock },
    ],
  }).compile();
  return {
    service: moduleRef.get(InvitationsService),
    clock,
    inserted,
    retired,
  };
}

describe('InvitationsService', () => {
  it('issues a t.me link with a URL-safe token and stores only its hash', async () => {
    const { service, clock, inserted } = await setup();

    const issued = await service.issue({
      userId: 'operator-1',
      phone: '+998901234567',
      actorId: 'manager-1',
    });

    const token = START_PATTERN.exec(issued.link)?.[1];
    expect(token).toBeDefined();
    expect(issued.link).toBe(buildInvitationLink(BOT, token ?? ''));
    expect(inserted).toHaveLength(1);
    expect(inserted[0]?.tokenHash).toBe(hashOpaqueToken(token ?? ''));
    expect(JSON.stringify(inserted)).not.toContain(token);
    expect(inserted[0]?.expiresAt).toEqual(
      new Date(clock.now().getTime() + TTL_HOURS * MS_PER_HOUR),
    );
    expect(issued.ttlHours).toBe(TTL_HOURS);
  });

  it('refuses to issue without the bot username (nothing is stored)', async () => {
    const { service, inserted } = await setup(null);

    await expect(
      service.issue({
        userId: 'operator-1',
        phone: '+998901234567',
        actorId: 'manager-1',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.SERVICE_UNAVAILABLE });
    expect(inserted).toHaveLength(0);
  });

  it('retires live links as revoked and overdue ones as expired', async () => {
    const { service, retired } = await setup();

    await service.retireActive('operator-1', 'manager-1');

    expect(
      retired.map(({ id, retirement }) => [id, retirement.status]),
    ).toEqual([
      ['live', InvitationStatus.Revoked],
      ['stale', InvitationStatus.Expired],
    ]);
  });

  it('computes the effective status of an overdue active link', () => {
    const now = new Date();
    expect(
      effectiveInvitationStatus(
        { status: InvitationStatus.Active, expiresAt: now },
        now,
      ),
    ).toBe(InvitationStatus.Expired);
    expect(
      effectiveInvitationStatus(
        { status: InvitationStatus.Used, expiresAt: new Date(0) },
        now,
      ),
    ).toBe(InvitationStatus.Used);
  });
});
