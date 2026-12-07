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
} as const;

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
  [BasketFrequency.Week]: SystemParameterKey.CollectionDaysWeek,
  [BasketFrequency.TwoWeeks]: SystemParameterKey.CollectionDaysTwoWeeks,
  [BasketFrequency.Month]: SystemParameterKey.CollectionDaysMonth,
};

/** Уникальный индекс кода корзины (схема baskets). */
export const BASKET_CODE_UNIQUE = 'baskets_code_uq';
