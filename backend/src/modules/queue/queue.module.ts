import { Module } from '@nestjs/common';
import { IdempotencyModule } from '../../common/idempotency/idempotency.module';
import { BotOutboxModule } from '../bot-outbox/bot-outbox.module';
import { LocksModule } from '../locks/locks.module';
import { OfficeMailModule } from '../office-mail/office-mail.module';
import { ExportsModule } from '../exports/exports.module';
import { PhotosModule } from '../photos/photos.module';
import { WavesModule } from '../waves/waves.module';
import { CollectionTicker } from './collection-ticker.service';
import { QueueRuntime } from './queue-runtime.service';
import { QueuesController } from './queues.controller';
import { QueuesService } from './queues.service';

/**
 * Фоновые задачи (BE-2.12): BullMQ поверх `REDIS_URL`, повторяющийся тик планировщика волн,
 * панель очередей для суперадмина. Бизнес-логика — в модуле waves; здесь только запуск.
 */
@Module({
  imports: [
    WavesModule,
    LocksModule,
    BotOutboxModule,
    PhotosModule,
    IdempotencyModule,
    OfficeMailModule,
    ExportsModule,
  ],
  controllers: [QueuesController],
  providers: [QueueRuntime, QueuesService, CollectionTicker],
  exports: [CollectionTicker],
})
export class QueueModule {}
