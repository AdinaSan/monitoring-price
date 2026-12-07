import { Injectable, Logger } from '@nestjs/common';
import { LockReleaseReason, SystemParameterKey } from '../../common/enums';
import { DomainEventBus } from '../../common/events/domain-event-bus';
import { addMs, MS_PER_MINUTE } from '../../common/time/clock';
import { ParametersService } from '../parameters/parameters.service';
import { LOCK_EXPIRY_BATCH_SIZE } from './locks.constants';
import { LockReleaser, releaseEvents } from './lock-releaser.service';
import { LockReminderNotifier } from './lock-reminder-notifier';
import { TaskLocksRepository } from './task-locks.repository';

export interface LockTickResult {
  /** Снято блокировок по таймауту. */
  expired: number;
  /** Отправлено напоминаний. */
  reminded: number;
}

/**
 * Автоосвобождение маркетов и напоминания (BE-3.03; ТЗ §7 правило 1, §11 «Блокировка истекла»).
 *
 * - В `expires_at` (последняя активность + `lock_timeout_minutes`) блокировка снимается
 *   с причиной `expired`; момент освобождения — сам `expires_at`, данные сохраняются.
 *   Каждая блокировка — своя транзакция: повторная проверка срока под блокировкой строки,
 *   поэтому активность, пришедшая между выборкой и снятием, маркет не отнимает.
 * - Когда до `expires_at` осталось не больше `lock_reminder_minutes` — напоминание один раз
 *   (`reminder_sent_at`; активность его сбрасывает).
 *
 * Вызывается тиком (BullMQ, `LOCKS_TICK_EVERY_MS`, и тиком планировщика); безопасен при
 * параллельном запуске на нескольких инстансах. Точность — период тика; кроме того,
 * `take` и `GET /app/tasks` считают истёкшую блокировку снятой сразу.
 */
@Injectable()
export class LockExpiryProcessor {
  private readonly logger = new Logger(LockExpiryProcessor.name);

  constructor(
    private readonly repository: TaskLocksRepository,
    private readonly releaser: LockReleaser,
    private readonly parameters: ParametersService,
    private readonly reminders: LockReminderNotifier,
    private readonly events: DomainEventBus,
  ) {}

  async process(now: Date): Promise<LockTickResult> {
    const expired = await this.expire(now);
    const reminderMinutes = await this.parameters.getInteger(
      SystemParameterKey.LockReminderMinutes,
    );
    const due = await this.repository.markReminders(
      now,
      addMs(now, reminderMinutes * MS_PER_MINUTE),
    );
    await this.reminders.remind(due);
    if (expired > 0 || due.length > 0) {
      this.logger.log(`Locks tick: ${expired} expired, ${due.length} reminded`);
    }
    return { expired, reminded: due.length };
  }

  private async expire(now: Date): Promise<number> {
    let expired = 0;
    for (const lockId of await this.repository.expiredIds(
      now,
      LOCK_EXPIRY_BATCH_SIZE,
    )) {
      const released = await this.repository.transaction(async (tx) => {
        const lock = await this.repository.byId(tx, lockId);
        if (
          lock === undefined ||
          lock.releasedAt !== null ||
          lock.expiresAt > now
        ) {
          return null;
        }
        return this.releaser.release(tx, lock, {
          at: lock.expiresAt,
          reason: LockReleaseReason.Expired,
          by: null,
        });
      });
      if (released !== null) {
        expired += 1;
        await this.events.publish(
          ...releaseEvents(released, now.toISOString()),
        );
      }
    }
    return expired;
  }
}
