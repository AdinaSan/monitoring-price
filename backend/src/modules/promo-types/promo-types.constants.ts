/** Ограничения полей типа промо. */
export const PROMO_TYPE_LIMITS = {
  NAME_MAX_LENGTH: 100,
  CODE_MAX_LENGTH: 40,
  /** N и M механики N+M: smallint, но больше 99 в акциях не бывает. */
  BUNDLE_QTY_MAX: 99,
  INPUT_FIELDS_MAX: 10,
} as const;

/** Стабильный код: латиница в нижнем регистре, цифры и `_`. */
export const PROMO_CODE_PATTERN = /^[a-z][a-z0-9_]*$/;

/** Префикс кода, который сервер присваивает типам, созданным в админке. */
export const GENERATED_PROMO_CODE_PREFIX = 'promo_';
export const GENERATED_PROMO_CODE_LENGTH = 8;
