/*
 * Перечисления цикла сбора: корзины, волны, задания, строки (ТЗ, разделы 3, 4, 7, 9).
 * Значения совпадают с Postgres-enum в src/database/schema/enums.ts.
 */

/** Тип корзины (Q-61): регулярная собирается по расписанию, разовая — один раз по запросу. */
export enum BasketKind {
  Regular = 'regular',
  Once = 'once',
}

/**
 * Откуда берётся состав корзины (Q-61): `file` — xlsx корзины (версии загружаются вручную);
 * `set` — все SKU справочника с меткой набора; `list` — SKU, выбранные в админке. Для `set` и
 * `list` версия корзины собирается системой из справочника и файла «Цены и продажи».
 */
export enum BasketComposition {
  File = 'file',
  Set = 'set',
  List = 'list',
}

/** Повтор волн корзины (ТЗ, раздел 9: неделя, 2 недели, месяц; `once` — одна волна по датам). */
export enum BasketFrequency {
  Once = 'once',
  Week = 'week',
  TwoWeeks = 'two_weeks',
  Month = 'month',
}

/** Состояние версии корзины (загрузка xlsx → применение → замена новой версией). */
export enum BasketVersionStatus {
  /** Загружена, проверяется; в волны не идёт. */
  Draft = 'draft',
  /** Текущая версия: из неё создаётся следующая волна. Одна на корзину. */
  Active = 'active',
  /** Заменена более новой; волны, созданные из неё, ссылаются на неё навсегда. */
  Superseded = 'superseded',
}

/** Состояние волны. */
export enum WaveStatus {
  Active = 'active',
  /** Срок сбора истёк или менеджер закрыл волну досрочно (Q-08). */
  Closed = 'closed',
}

/** Почему волна закрыта (Q-08). */
export enum WaveCloseReason {
  Deadline = 'deadline',
  Manual = 'manual',
}

/**
 * Статус маркета в волне (ТЗ, раздел 7). Значения — как `MARKET_STATUS` в `@pm/i18n`.
 * `not_collected` («Не собрано», Q-08, BE-2.14) пока есть только в backend: подпись
 * и значение в `@pm/i18n` добавляет координатор (см. statuses-parity.spec.ts).
 */
export enum MarketStatus {
  NotStarted = 'not_started',
  InProgress = 'in_progress',
  Collected = 'collected',
  Rework = 'rework',
  Approved = 'approved',
  // waves
  /** Срок волны истёк, а маркет никто не взял (Q-08). Ставит только система. */
  NotCollected = 'not_collected',
}

/** Статус строки (SKU в задании, ТЗ, раздел 7). Значения — как `ROW_STATUS` в `@pm/i18n`. */
export enum RowStatus {
  NotMarked = 'not_marked',
  Actual = 'actual',
  Entered = 'entered',
  Attention = 'attention',
  Rework = 'rework',
  OfficeChecked = 'office_checked',
}

/** Наличие товара на полке (ТЗ, раздел 9: in, oos, analog). */
export enum RowAvailability {
  InStock = 'in',
  OutOfStock = 'oos',
  Analog = 'analog',
}

/** Предупреждение по строке (ТЗ, раздел 4): ставит статус «Внимание», просим фото ценника. */
export enum RowWarning {
  /** Цена отличается от прошлой больше порога (параметр системы). */
  PriceDeviation = 'price_deviation',
  /** Цена похожа на лишний ноль. */
  ExtraZero = 'extra_zero',
  /**
   * Цена в `price_ratio_review_threshold` раз (2) и более выше или ниже цены Korzinka
   * (BE-4.12, ответ 4.5 отдела ценообразования): строка не идёт в PI до проверки офиса.
   */
  OurPriceGap = 'our_price_gap',
}

/** Действие в истории строки (ТЗ, раздел 9: row_event.action). */
export enum RowEventAction {
  Enter = 'enter',
  Actual = 'actual',
  Accept = 'accept',
  Edit = 'edit',
  Return = 'return',
  Thanks = 'thanks',
  /**
   * Ввод из офлайн-очереди не применён: блокировка истекла, а строку уже изменил офис
   * или другой оператор (приоритет у офиса). В `new_value` — то, что прислал телефон.
   */
  OfflineConflict = 'offline_conflict',
}

/** Откуда пришло изменение. */
export enum ChangeSource {
  MiniApp = 'mini_app',
  Admin = 'admin',
  /** Отправлено из офлайн-очереди телефона (WA-4.05, BE-4.06). */
  OfflineSync = 'offline_sync',
  System = 'system',
}

/** Как оператор назначен на задание (Q-06). */
export enum AssignmentKind {
  /** Постоянное закрепление «оператор → маркет», применяется к каждой новой волне. */
  Permanent = 'permanent',
  /** Разовое — только на эту волну. */
  OneTime = 'one_time',
  /** Оператор корзины: маркет без закреплённого оператора получен при распределении. */
  Basket = 'basket',
  /** Оператор взял свободный маркет сам (режим свободного выбора). */
  SelfPicked = 'self_picked',
}

/** Почему снята блокировка маркета (ТЗ, раздел 7, правило 1; раздел 11). */
export enum LockReleaseReason {
  /** Оператор освободил маркет сам. */
  Released = 'released',
  /** Оператор завершил сбор. */
  Finished = 'finished',
  /** Без активности дольше таймаута — автоосвобождение. */
  Expired = 'expired',
  /** Офис снял блокировку вручную. */
  UnlockedByOffice = 'unlocked_by_office',
  /** Доступ оператора отключён. */
  OperatorDisabled = 'operator_disabled',
  /** Волна закрыта по сроку (Q-08). */
  WaveClosed = 'wave_closed',
}
