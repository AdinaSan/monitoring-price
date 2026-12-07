/** Ограничения полей сотрудника офиса. */
export const USER_LIMITS = {
  FULL_NAME_MAX_LENGTH: 200,
  EMAIL_MAX_LENGTH: 254,
  SEARCH_MAX_LENGTH: 100,
  /** Регионов Узбекистана 14 — с запасом на будущие изменения справочника. */
  REGIONS_MAX: 50,
} as const;

/** Логин: латиница в нижнем регистре, цифры и `. _ - @` (можно завести логин почтой). */
export const LOGIN_PATTERN = /^[a-z0-9._@-]+$/;
