/** Границы полей из контракта API (`backend/openapi.json`). */
export const LOGIN_MIN_LENGTH = 3;
export const LOGIN_MAX_LENGTH = 64;
export const PASSWORD_MIN_LENGTH = 1;
export const PASSWORD_MAX_LENGTH = 128;
export const FULL_NAME_MAX_LENGTH = 200;
export const EMAIL_MAX_LENGTH = 254;
export const SEARCH_MAX_LENGTH = 100;
/** Сколько id принимает параметр `ids` списков SKU, сетей и категорий; больше — несколькими запросами. */
export const IDS_QUERY_MAX = 100;
/** Логин: латиница, цифры и `. _ - @` (сервер приводит к нижнему регистру). */
export const LOGIN_PATTERN = /^[a-zA-Z0-9._@-]+$/;
