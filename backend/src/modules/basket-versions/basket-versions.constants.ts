/**
 * Пределы значений строки корзины — по типам колонок (src/database/schema/columns.helpers.ts):
 * цены — int4 (целые сум), объём продаж — numeric(14,3), закуп — numeric(14,4).
 */
export const BASKET_ITEM_LIMITS = {
  PRICE_MAX: 2_147_483_647,
  SALES_VOLUME_MAX: 99_999_999_999,
  SALES_VOLUME_SCALE: 3,
  PURCHASE_PRICE_MAX: 9_999_999_999,
  PURCHASE_PRICE_SCALE: 4,
} as const;

/** Знаков после запятой в процентах изменений (сравнение версий, предупреждения). */
export const PERCENT_SCALE = 1;

/** Поиск по составу версии. */
export const VERSION_ITEMS_SEARCH_MAX_LENGTH = 100;
