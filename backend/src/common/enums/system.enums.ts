/*
 * Перечисления экспорта, индексов, уведомлений и параметров (ТЗ, разделы 4, 5, 6, 12).
 * Значения совпадают с Postgres-enum в src/database/schema/enums.ts.
 */

/** Состояние фоновой выгрузки xlsx (ТЗ, раздел 11: «Экспорт упал» → «Ошибка» и «Повторить»). */
export enum ExportStatus {
  Queued = 'queued',
  Running = 'running',
  Completed = 'completed',
  Failed = 'failed',
}

/** Тип ссылок на фото в выгрузке (ТЗ, раздел 5). */
export enum PhotoLinkMode {
  /** Открываются только после входа в админку. */
  AdminOnly = 'admin_only',
  /** Временные: открываются без входа, срок ограничен, можно отозвать. */
  Temporary = 'temporary',
}

/** Вид прайс-индекса (ТЗ, раздел 6). */
export enum PiMode {
  /** Фактический: по цене на полке с акциями. */
  Fact = 'fact',
  /** Регулярный: по цене без акции. */
  Regular = 'regular',
  /** Отдельный «PI по карте». */
  Card = 'card',
}

/** Канал уведомления: оператору — Telegram, офису — почта (Q-05, Q-12). */
export enum NotificationChannel {
  Telegram = 'telegram',
  Email = 'email',
}

/** Событие уведомления (ТЗ, раздел 4; BE-4.08, BE-4.11). */
export enum NotificationEvent {
  /** Оператору: текст приглашения, которым менеджер делится ссылкой (не отключается). */
  Invite = 'invite',
  /** Оператору: новое задание. */
  NewTask = 'new_task',
  /** Оператору: напоминание до автоосвобождения маркета. */
  LockExpiryReminder = 'lock_expiry_reminder',
  /** Оператору: строка возвращена на доработку с комментарием. */
  RowReturned = 'row_returned',
  /** Оператору: сводка благодарностей раз в день. */
  ThanksDigest = 'thanks_digest',
  /** Оператору: итог сбора. */
  CollectionSummary = 'collection_summary',
  /** Оператору: сбор завершён автоматически по сроку волны (Q-08). */
  CollectionAutoFinished = 'collection_auto_finished',
  /** Офису: строки ждут проверки (утренняя сводка). */
  RowsPendingReview = 'rows_pending_review',
  /** Офису: волна собрана. */
  WaveCollected = 'wave_collected',
  /** Офису: выгрузка готова. */
  ExportReady = 'export_ready',
  /** Офису: оператору отказано во входе (номер не совпал). */
  OperatorLoginDenied = 'operator_login_denied',
}

/** Тип значения параметра системы — по нему валидируется `value` (jsonb). */
export enum SystemParameterType {
  Integer = 'integer',
  Decimal = 'decimal',
  Boolean = 'boolean',
  String = 'string',
  /** Время суток `HH:MM` в часовом поясе APP_TZ. */
  TimeOfDay = 'time_of_day',
}

/** Формат показа метрики (BE-5.17): число, проценты (0,25 → 25 %), сумы. */
export enum MetricFormat {
  Number = 'number',
  Percent = 'percent',
  Sum = 'sum',
}

/** Уровень, на котором метрика считается: по каким строкам группируется расчёт (BE-5.17). */
export enum MetricLevel {
  Sku = 'sku',
  Competitor = 'competitor',
  Basket = 'basket',
  Category = 'category',
  Km = 'km',
  Region = 'region',
  Wave = 'wave',
}
