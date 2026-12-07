import { Test } from '@nestjs/testing';
import { FakeClock } from '../../common/testing/fake-clock';
import { Clock, MS_PER_SECOND } from '../../common/time/clock';
import { AppConfigService } from '../../config/app-config.service';
import { BotStatusRepository } from './bot-status.repository';
import { BotStatusService } from './bot-status.service';

const THRESHOLD_SECONDS = 180;

async function setup() {
  let stored: Date | null = null;
  const repository = {
    touch: (at: Date) => {
      stored = at;
      return Promise.resolve();
    },
    lastSeenAt: () => Promise.resolve(stored),
  };
  const clock = new FakeClock();
  const moduleRef = await Test.createTestingModule({
    providers: [
      BotStatusService,
      { provide: BotStatusRepository, useValue: repository },
      { provide: AppConfigService, useValue: { get: () => THRESHOLD_SECONDS } },
      { provide: Clock, useValue: clock },
    ],
  }).compile();
  return { service: moduleRef.get(BotStatusService), clock };
}

describe('BotStatusService', () => {
  it('is offline with no last_seen_at before the first heartbeat', async () => {
    const { service } = await setup();
    expect(await service.status()).toEqual({
      online: false,
      last_seen_at: null,
      threshold_seconds: THRESHOLD_SECONDS,
    });
  });

  it('is online right after a heartbeat and exactly at the threshold', async () => {
    const { service, clock } = await setup();
    await service.heartbeat();
    const seen = clock.now().toISOString();
    expect((await service.status()).online).toBe(true);
    clock.advance(THRESHOLD_SECONDS * MS_PER_SECOND);
    const status = await service.status();
    expect(status.online).toBe(true);
    expect(status.last_seen_at).toBe(seen);
  });

  it('goes offline after the threshold and returns on the next heartbeat', async () => {
    const { service, clock } = await setup();
    await service.heartbeat();
    clock.advance(THRESHOLD_SECONDS * MS_PER_SECOND + 1);
    expect((await service.status()).online).toBe(false);
    await service.heartbeat();
    expect((await service.status()).online).toBe(true);
  });
});
