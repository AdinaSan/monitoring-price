import { Test } from '@nestjs/testing';
import { BotOutboxType } from '../../../common/enums';
import { AppConfigService } from '../../../config/app-config.service';
import { ParametersService } from '../../parameters/parameters.service';
import {
  BotOutboxRepository,
  type NewOutboxRecord,
} from '../bot-outbox.repository';
import {
  type OperatorDayFeedback,
  ThanksDigestRepository,
} from './thanks-digest.repository';
import {
  thanksDigestDedupKey,
  ThanksDigestScheduler,
} from './thanks-digest.scheduler';

const TIME_ZONE = 'Asia/Tashkent';
const DIGEST_TIME = '19:00';
/** 18:59 и 19:05 по Ташкенту (UTC+5). */
const BEFORE = new Date('2026-12-07T13:59:00.000Z');
const AFTER = new Date('2026-12-07T14:05:00.000Z');

const FEEDBACK: OperatorDayFeedback[] = [
  { operatorId: 'op-thanked', accepted: 12, thanks: 3 },
  { operatorId: 'op-accepted-only', accepted: 5, thanks: 0 },
];

async function setup() {
  const enqueued: NewOutboxRecord[] = [];
  const feedbackBetween = jest.fn(() => Promise.resolve(FEEDBACK));
  const moduleRef = await Test.createTestingModule({
    providers: [
      ThanksDigestScheduler,
      { provide: ThanksDigestRepository, useValue: { feedbackBetween } },
      {
        provide: BotOutboxRepository,
        useValue: {
          recipients: (ids: readonly string[]) =>
            Promise.resolve(
              ids.map((userId) => ({ userId, telegramId: 42, language: 'ru' })),
            ),
          enqueue: (records: NewOutboxRecord[]) => {
            enqueued.push(...records);
            return Promise.resolve(records.length);
          },
        },
      },
      {
        provide: ParametersService,
        useValue: { getString: () => Promise.resolve(DIGEST_TIME) },
      },
      { provide: AppConfigService, useValue: { get: () => TIME_ZONE } },
    ],
  }).compile();
  return {
    scheduler: moduleRef.get(ThanksDigestScheduler),
    enqueued,
    feedbackBetween,
  };
}

describe('ThanksDigestScheduler (BE-4.08, BOT-4.04)', () => {
  it('waits for thanks_digest_time in APP_TZ', async () => {
    const { scheduler, enqueued, feedbackBetween } = await setup();
    await expect(scheduler.run(BEFORE)).resolves.toBe(0);
    expect(feedbackBetween).not.toHaveBeenCalled();
    expect(enqueued).toEqual([]);
  });

  it('sends one digest to each thanked operator for the local day, once a day', async () => {
    const { scheduler, enqueued, feedbackBetween } = await setup();
    await expect(scheduler.run(AFTER)).resolves.toBe(1);
    expect(feedbackBetween).toHaveBeenCalledWith(
      new Date('2026-12-06T19:00:00.000Z'),
      AFTER,
    );
    expect(enqueued).toEqual([
      expect.objectContaining({
        type: BotOutboxType.ThanksDigest,
        userId: 'op-thanked',
        dedupKey: thanksDigestDedupKey('2026-12-07', 'op-thanked'),
        payload: { date: '2026-12-07', accepted: 12, thanks: 3 },
      }),
    ]);
    await expect(scheduler.run(AFTER)).resolves.toBe(0);
    expect(feedbackBetween).toHaveBeenCalledTimes(1);
  });
});
