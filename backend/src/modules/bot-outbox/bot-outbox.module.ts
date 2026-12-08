import { Module } from '@nestjs/common';
import { BotBlockedController } from './bot-blocked.controller';
import { BotOutboxEnqueuer } from './bot-outbox.enqueuer';
import { BotOutboxPublisher } from './bot-outbox.publisher';
import { BotOutboxRepository } from './bot-outbox.repository';
import { ThanksDigestRepository } from './thanks-digest/thanks-digest.repository';
import { ThanksDigestScheduler } from './thanks-digest/thanks-digest.scheduler';

/**
 * Outbox уведомлений бота (BE-3.11): запись в БД по доменному событию → выгрузка в Redis
 * Streams тиком (`BotOutboxPublisher.drain`); отметка «бот заблокирован» от бота.
 * Контракт — `backend/docs/contracts/realtime-events.md`.
 */
@Module({
  controllers: [BotBlockedController],
  providers: [
    BotOutboxRepository,
    BotOutboxEnqueuer,
    BotOutboxPublisher,
    ThanksDigestRepository,
    ThanksDigestScheduler,
  ],
  exports: [
    BotOutboxPublisher,
    BotOutboxEnqueuer,
    BotOutboxRepository,
    ThanksDigestScheduler,
  ],
})
export class BotOutboxModule {}
