import { Module } from '@nestjs/common';
import { AdminLocksController } from './admin-locks.controller';
import { LockExpiryProcessor } from './lock-expiry.processor';
import { LockReleaser } from './lock-releaser.service';
import { LockReminderNotifier } from './lock-reminder-notifier';
import { OfficeUnlockService } from './office-unlock.service';
import { TaskLocksRepository } from './task-locks.repository';

/**
 * Жизненный цикл блокировки маркета (BE-3.02, BE-3.03): освобождение с сохранением данных,
 * автоосвобождение по таймауту и напоминание, снятие офисом. Взятие маркета — модуль app-tasks.
 */
@Module({
  controllers: [AdminLocksController],
  providers: [
    TaskLocksRepository,
    LockReleaser,
    LockReminderNotifier,
    LockExpiryProcessor,
    OfficeUnlockService,
  ],
  exports: [TaskLocksRepository, LockReleaser, LockExpiryProcessor],
})
export class LocksModule {}
