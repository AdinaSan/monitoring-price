import { Injectable } from '@nestjs/common';
import { DomainEventBus } from '../../common/events/domain-event-bus';
import { DomainEventType } from '../../common/events/domain-events';
import { Clock } from '../../common/time/clock';
import type { DueReminder } from './task-locks.repository';

/**
 * Напоминание «маркет скоро освободится» (ТЗ §4 «Бот», §7 правило 1; BE-3.03, BE-4.08).
 * Момент отправки и «ровно один раз» решает LockExpiryProcessor (`reminder_sent_at`);
 * здесь — событие `lock.reminder_due`, по нему outbox ставит `lock.reminder` в бот.
 */
@Injectable()
export class LockReminderNotifier {
  constructor(
    private readonly bus: DomainEventBus,
    private readonly clock: Clock,
  ) {}

  async remind(reminders: readonly DueReminder[]): Promise<void> {
    const occurredAt = this.clock.now().toISOString();
    await this.bus.publish(
      ...reminders.map((reminder) => ({
        type: DomainEventType.LockReminderDue as const,
        taskId: reminder.taskId,
        operatorId: reminder.operatorId,
        expiresAt: reminder.expiresAt.toISOString(),
        occurredAt,
      })),
    );
  }
}
