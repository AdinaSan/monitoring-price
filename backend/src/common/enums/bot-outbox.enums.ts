/**
 * Тип уведомления в outbox бота (Redis Streams, контракт `backend/docs/contracts/realtime-events.md`).
 * Тексты — шаблоны бота на RU/UZ/EN; бэкенд передаёт только данные (`payload`).
 */
export enum BotOutboxType {
  /** Создана волна, оператору назначены маркеты (одно сообщение на оператора на волну). */
  TaskAssigned = 'task.assigned',
  /** За `lock_reminder_minutes` до автоосвобождения маркета (S4). */
  LockReminder = 'lock.reminder',
  /** Офис вернул строки на доработку (S4). */
  RowsReturned = 'rows.returned',
  /** Сбор завершён (S4). */
  CollectionSummary = 'collection.summary',
  /** Сводка благодарностей в 19:00 (S4). */
  ThanksDigest = 'thanks.digest',
  /** Офис отвязал Telegram оператора: системное сообщение «доступ закрыт», `payload` пустой. */
  OperatorUnlinked = 'operator.unlinked',
}
