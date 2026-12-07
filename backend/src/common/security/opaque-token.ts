import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/*
 * Случайные непрозрачные токены (ссылки-приглашения, сессии Mini App) и сравнение секретов.
 * В БД хранится только SHA-256 от токена: утечка таблицы не даёт ни войти, ни активировать ссылку.
 */

const TOKEN_ENCODING = 'base64url';
const HASH_ALGORITHM = 'sha256';
const HASH_ENCODING = 'hex';

/** Энтропия токена по умолчанию: 32 байта = 256 бит (43 символа base64url). */
export const OPAQUE_TOKEN_BYTES = 32;

/**
 * Случайный токен в алфавите base64url `[A-Za-z0-9_-]` (без `=`), с необязательным префиксом.
 * Подходит для Telegram `start`-параметра (до 64 символов того же алфавита).
 */
export function generateOpaqueToken(
  prefix = '',
  bytes = OPAQUE_TOKEN_BYTES,
): string {
  return `${prefix}${randomBytes(bytes).toString(TOKEN_ENCODING)}`;
}

/** SHA-256 от токена (hex). Соль не нужна: токен случайный и длинный, перебор невозможен. */
export function hashOpaqueToken(token: string): string {
  return createHash(HASH_ALGORITHM).update(token).digest(HASH_ENCODING);
}

/**
 * Сравнение секретов за постоянное время. Строки сначала хешируются: буферы одной длины,
 * так что ни содержимое, ни длина ожидаемого значения не утекают через время ответа.
 */
export function secretsEqual(received: string, expected: string): boolean {
  const left = createHash(HASH_ALGORITHM).update(received).digest();
  const right = createHash(HASH_ALGORITHM).update(expected).digest();
  return timingSafeEqual(left, right);
}
