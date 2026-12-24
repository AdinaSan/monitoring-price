import { BasketFrequency, SystemParameterKey } from '../../common/enums';

/** Ограничения полей корзины. */
export const BASKET_LIMITS = {
  CODE_PATTERN: /^[A-Z][A-Z0-9_]*$/,
  CODE_MAX_LENGTH: 32,
  NAME_MAX_LENGTH: 120,
  DESCRIPTION_MAX_LENGTH: 1_000,
  /** Срок сбора не длиннее месячного цикла. */
  COLLECTION_DAYS_MAX: 31,
  /** Маркетов в одном запросе привязки по списку id. */
  STORE_IDS_MAX: 500,
  /** Операторов у одной корзины. */
  OPERATOR_IDS_MAX: 200,
} as const;

/** Откуда у маркета корзины оператор. */
export enum BasketStoreOperatorSource {
  /** Закреплён за маркетом — собирает его во всех корзинах. */
  Store = 'store',
  /** Операторы корзины в регионе маркета — достанется одному из них. */
  Basket = 'basket',
}

/** Фильтр списка корзин по архиву. */
export enum BasketArchiveFilter {
  Active = 'active',
  Archived = 'archived',
  All = 'all',
}

/** Срок сбора по умолчанию для частоты (Q-08) — параметры системы. */
export const COLLECTION_DAYS_PARAMETER: Readonly<
  Record<BasketFrequency, SystemParameterKey>
> = {
  [BasketFrequency.Once]: SystemParameterKey.CollectionDaysWeek,
  [BasketFrequency.Week]: SystemParameterKey.CollectionDaysWeek,
  [BasketFrequency.TwoWeeks]: SystemParameterKey.CollectionDaysTwoWeeks,
  [BasketFrequency.Month]: SystemParameterKey.CollectionDaysMonth,
};

/** Наибольшая длительность сбора при повторе: волны одной корзины не должны накладываться. */
export const REPEAT_PERIOD_DAYS: Readonly<Record<BasketFrequency, number>> = {
  [BasketFrequency.Once]: BASKET_LIMITS.COLLECTION_DAYS_MAX,
  [BasketFrequency.Week]: 7,
  [BasketFrequency.TwoWeeks]: 14,
  [BasketFrequency.Month]: 28,
};

/** Уникальный индекс кода корзины (схема baskets). */
export const BASKET_CODE_UNIQUE = 'baskets_code_uq';
