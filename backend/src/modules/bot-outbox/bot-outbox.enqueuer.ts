import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { BotOutboxType } from '../../common/enums';
import { DomainEventBus } from '../../common/events/domain-event-bus';
import {
  type DomainEvent,
  DomainEventType,
  type CollectionFinishedEvent,
  type RowsReturnedEvent,
  type LockReminderDueEvent,
  type TasksAssignedEvent,
} from '../../common/events/domain-events';
import { taskAssignedDedupKey, waveNumberLabel } from './bot-outbox.constants';
import {
  BotOutboxRepository,
  type NewOutboxRecord,
} from './bot-outbox.repository';

/**
 * Ставит уведомления в outbox по доменным событиям (BE-3.11). Сейчас — «Новое задание»
 * (`tasks.assigned` → `task.assigned`, одно сообщение на оператора на волну; контракт
 * realtime-events.md). Остальные типы (напоминание, возврат, итог) — S4.
 */
@Injectable()
export class BotOutboxEnqueuer implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BotOutboxEnqueuer.name);
  private unsubscribe: (() => void) | null = null;

  constructor(
    private readonly bus: DomainEventBus,
    private readonly repository: BotOutboxRepository,
  ) {}

  onModuleInit(): void {
    this.unsubscribe = this.bus.subscribe((event) => this.onEvent(event));
  }

  onModuleDestroy(): void {
    this.unsubscribe?.();
  }

  private async onEvent(event: DomainEvent): Promise<void> {
    if (event.type === DomainEventType.TasksAssigned) {
      await this.enqueueTaskAssigned(event);
    } else if (event.type === DomainEventType.CollectionFinished) {
      await this.enqueueCollectionSummary(event);
    } else if (event.type === DomainEventType.LockReminderDue) {
      await this.enqueueLockReminder(event);
    } else if (event.type === DomainEventType.RowsReturned) {
      await this.enqueueRowsReturned(event);
    }
  }

  async enqueueTaskAssigned(event: TasksAssignedEvent): Promise<number> {
    const [recipient] = await this.repository.recipients([event.operatorId]);
    const wave = await this.repository.waveSummary(event.waveId);
    if (recipient === undefined || wave === undefined) {
      return 0;
    }
    const stores = await this.repository.taskStores(event.taskIds);
    const record: NewOutboxRecord = {
      type: BotOutboxType.TaskAssigned,
      userId: recipient.userId,
      dedupKey: taskAssignedDedupKey(
        event.waveId,
        recipient.userId,
        event.taskIds,
      ),
      telegramId: recipient.telegramId,
      language: recipient.language,
      payload: {
        wave_number: waveNumberLabel(wave.isoYear, wave.number),
        basket_name: wave.basketName,
        deadline: wave.endsAt.toISOString(),
        tasks: stores.map((store) => ({
          task_id: store.taskId,
          store_name: store.storeName,
        })),
      },
    };
    const created = await this.repository.enqueue([record]);
    if (created > 0) {
      this.logger.log(`Outbox: task.assigned for ${recipient.userId}`);
    }
    return created;
  }

  /** Итог сбора (`collection.summary`): одно сообщение на завершение маркета. */
  async enqueueCollectionSummary(
    event: CollectionFinishedEvent,
  ): Promise<number> {
    const [recipient] = await this.repository.recipients([event.operatorId]);
    if (recipient === undefined) {
      return 0;
    }
    return this.repository.enqueue([
      {
        type: BotOutboxType.CollectionSummary,
        userId: recipient.userId,
        dedupKey: `collection.summary:${event.taskId}:${event.occurredAt}`,
        telegramId: recipient.telegramId,
        language: recipient.language,
        payload: {
          task_id: event.taskId,
          store_name: event.storeName,
          done: event.summary.marked,
          total: event.summary.total,
          photos: event.summary.photos,
          warnings: event.summary.warnings,
        },
      },
    ]);
  }

  /**
   * Возврат строк на доработку (`rows.returned`, BOT-4.02): одно сообщение на действие офиса;
   * бот собирает текст «что исправить» по причинам на языке оператора.
   */
  async enqueueRowsReturned(event: RowsReturnedEvent): Promise<number> {
    if (event.operatorId === null || event.rows.length === 0) return 0;
    const [recipient] = await this.repository.recipients([event.operatorId]);
    if (recipient === undefined) return 0;
    return this.repository.enqueue([
      {
        type: BotOutboxType.RowsReturned,
        userId: recipient.userId,
        dedupKey: `rows.returned:${event.taskId}:${event.occurredAt}`,
        telegramId: recipient.telegramId,
        language: recipient.language,
        payload: {
          task_id: event.taskId,
          store_name: event.storeName,
          count: event.rows.length,
          rows: event.rows.map((row) => ({
            row_id: row.rowId,
            sku_name: row.skuName,
            reason: row.reason,
            comment: row.comment,
          })),
        },
      },
    ]);
  }

  /** Напоминание «маркет скоро освободится» (`lock.reminder`): одно на блокировку и срок. */
  async enqueueLockReminder(event: LockReminderDueEvent): Promise<number> {
    const [recipient] = await this.repository.recipients([event.operatorId]);
    const storeName = await this.repository.storeNameOfTask(event.taskId);
    if (recipient === undefined || storeName === null) {
      return 0;
    }
    return this.repository.enqueue([
      {
        type: BotOutboxType.LockReminder,
        userId: recipient.userId,
        dedupKey: `lock.reminder:${event.taskId}:${event.expiresAt}`,
        telegramId: recipient.telegramId,
        language: recipient.language,
        payload: {
          task_id: event.taskId,
          store_name: storeName,
          expires_at: event.expiresAt,
        },
      },
    ]);
  }
}
