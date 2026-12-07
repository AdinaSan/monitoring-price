import type { LockReleaseReason, MarketStatus, RowStatus } from '../enums';

/**
 * Доменные события сбора цен. Публикуются ПОСЛЕ коммита транзакции; на них подписаны
 * SSE (`/app/events`, `/admin/events`) и outbox уведомлений бота.
 * Контракт: `backend/docs/contracts/realtime-events.md`.
 */
export enum DomainEventType {
  /** Строка задания изменилась (оператор внёс цену, «Актуально», офис принял/вернул). */
  RowChanged = 'row.changed',
  /** Изменился статус маркета в волне или его прогресс. */
  TaskChanged = 'task.changed',
  /** Оператор взял маркет (появилась блокировка). */
  TaskLocked = 'task.locked',
  /** Блокировка снята: оператор освободил, истекла, снял офис, отвязка, закрытие волны. */
  TaskReleased = 'task.released',
  /** Оператору назначены задания новой волны (для уведомления «Новое задание»). */
  TasksAssigned = 'tasks.assigned',
  /** Оператор завершил сбор маркета (итог в бот). */
  CollectionFinished = 'collection.finished',
  /** До автоосвобождения маркета осталось `lock_reminder_minutes` (напоминание в бот). */
  LockReminderDue = 'lock.reminder_due',
  /** Офис вернул строки маркета на доработку (сообщение оператору в бот, BOT-4.02). */
  RowsReturned = 'rows.returned',
}

interface EventBase {
  /** Время события, ISO 8601. */
  occurredAt: string;
}

export interface RowChangedEvent extends EventBase {
  type: DomainEventType.RowChanged;
  taskId: string;
  rowId: string;
  waveId: string;
  regionId: string;
  status: RowStatus;
  version: number;
}

export interface TaskChangedEvent extends EventBase {
  type: DomainEventType.TaskChanged;
  taskId: string;
  waveId: string;
  regionId: string;
  status: MarketStatus;
}

export interface TaskLockedEvent extends EventBase {
  type: DomainEventType.TaskLocked;
  taskId: string;
  waveId: string;
  regionId: string;
  operatorId: string;
  expiresAt: string;
}

export interface TaskReleasedEvent extends EventBase {
  type: DomainEventType.TaskReleased;
  taskId: string;
  waveId: string;
  regionId: string;
  operatorId: string;
  reason: LockReleaseReason;
}

export interface TasksAssignedEvent extends EventBase {
  type: DomainEventType.TasksAssigned;
  waveId: string;
  operatorId: string;
  taskIds: readonly string[];
}

export interface CollectionFinishedEvent extends EventBase {
  type: DomainEventType.CollectionFinished;
  taskId: string;
  operatorId: string;
  storeName: string;
  summary: { total: number; marked: number; photos: number; warnings: number };
}

export interface LockReminderDueEvent extends EventBase {
  type: DomainEventType.LockReminderDue;
  taskId: string;
  operatorId: string;
  expiresAt: string;
}

/** Строка, возвращённая на доработку: что исправить. */
export interface ReturnedRow {
  rowId: string;
  skuName: string;
  reason: string;
  comment: string | null;
}

export interface RowsReturnedEvent extends EventBase {
  type: DomainEventType.RowsReturned;
  taskId: string;
  /** Кому писать: назначенный оператор или собиравший маркет; null — некому. */
  operatorId: string | null;
  storeName: string;
  rows: ReturnedRow[];
}

export type DomainEvent =
  | RowChangedEvent
  | TaskChangedEvent
  | TaskLockedEvent
  | TaskReleasedEvent
  | TasksAssignedEvent
  | CollectionFinishedEvent
  | LockReminderDueEvent
  | RowsReturnedEvent;
