import { MANUAL_SKU_CODE_PREFIX } from '../../database/schema/constraints';

/** Ограничения полей SKU. */
export const SKU_LIMITS = {
  CODE_MAX_LENGTH: 40,
  NAME_MAX_LENGTH: 300,
  BRAND_MAX_LENGTH: 100,
  SPEC_MAX_LENGTH: 1000,
  SEARCH_MAX_LENGTH: 100,
  /** Фасовка — numeric(14,3); берём с запасом до миллиона единиц. */
  PACK_QTY_MAX: 1_000_000,
  KM_NUMBER_MAX: 9999,
  /** Наборов во входном списке (с запасом на повторы — они убираются). */
  SETS_INPUT_MAX: 20,
  /** Допустимые длины штрихкода EAN: EAN-8 и EAN-13. */
  EAN_LENGTHS: [8, 13],
} as const;

/** Сколько цифр в номере ручного кода: `M-000123`. */
export const MANUAL_CODE_DIGITS = 6;

/** Строк в одном INSERT при пакетной загрузке. */
export const SKU_BULK_CHUNK_SIZE = 500;

export { MANUAL_SKU_CODE_PREFIX };

/** Допустимый SAP-код: латиница, цифры, `. _ / -`; не ручной `M-…`. */
export const SKU_CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;
