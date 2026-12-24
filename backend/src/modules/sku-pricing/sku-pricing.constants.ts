import { BASKET_ITEM_LIMITS } from '../basket-versions/basket-versions.constants';

/** Строк в одном INSERT при загрузке цен и продаж. */
export const SKU_PRICING_CHUNK_SIZE = 500;

/** Сколько неизвестных кодов перечисляем в сводке загрузки (в отчёте по строкам — все). */
export const UNKNOWN_CODES_LIMIT = 100;

/** Пределы значений — те же, что в файле корзины: цены int4, объём numeric(14,3), закуп numeric(14,4). */
export const SKU_PRICING_LIMITS = BASKET_ITEM_LIMITS;
