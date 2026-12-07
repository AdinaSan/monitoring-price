/**
 * Статусы по ТЗ, раздел 7. Единый источник значений: значения совпадают с ключами словаря
 * `row_status.*` / `market_status.*`, а backend зеркалит их в своих enum (то же написание, snake_case).
 * Лежат в `@pm/i18n`, потому что значения одновременно являются ключами перевода и нужны обоим фронтендам.
 */

/** Статус строки (SKU в задании). Порядок — как в ТЗ и в фильтре списка. */
export const ROW_STATUS = {
  /** Система: строка ещё не тронута. */
  NOT_MARKED: "not_marked",
  /** Оператор: цена не изменилась. */
  ACTUAL: "actual",
  /** Оператор: введена цена, «Нет в наличии» или аналог. */
  ENTERED: "entered",
  /** Система: цена отличается от прошлой больше порога или похожа на лишний ноль. */
  ATTENTION: "attention",
  /** Менеджер: вернул строку с комментарием. */
  REWORK: "rework",
  /** Менеджер: принял строку. */
  OFFICE_CHECKED: "office_checked",
} as const;

export type RowStatus = (typeof ROW_STATUS)[keyof typeof ROW_STATUS];

export const ROW_STATUSES: readonly RowStatus[] = Object.values(ROW_STATUS);

/** Статус маркета в волне. */
export const MARKET_STATUS = {
  /** Задание назначено, никто не взял. */
  NOT_STARTED: "not_started",
  /** Оператор взял маркет, маркет заблокирован за ним. */
  IN_PROGRESS: "in_progress",
  /** Оператор завершил сбор. */
  COLLECTED: "collected",
  /** Есть строки, возвращённые оператору. */
  REWORK: "rework",
  /** Утверждающий поставил финальный статус. */
  APPROVED: "approved",
  /** Срок сбора волны истёк, а маркет так и не взяли (Q-08). */
  NOT_COLLECTED: "not_collected",
} as const;

export type MarketStatus = (typeof MARKET_STATUS)[keyof typeof MARKET_STATUS];

export const MARKET_STATUSES: readonly MarketStatus[] = Object.values(MARKET_STATUS);

/** Ключ словаря для подписи статуса строки, например `row_status.office_checked`. */
export type RowStatusLabelKey = `row_status.${RowStatus}`;

/** Ключ словаря для подписи статуса маркета, например `market_status.in_progress`. */
export type MarketStatusLabelKey = `market_status.${MarketStatus}`;

export function rowStatusLabelKey(status: RowStatus): RowStatusLabelKey {
  return `row_status.${status}`;
}

export function marketStatusLabelKey(status: MarketStatus): MarketStatusLabelKey {
  return `market_status.${status}`;
}
