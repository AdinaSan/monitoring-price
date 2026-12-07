import { createHash, randomBytes } from 'node:crypto';
import { SESSION_TOKEN_BYTES } from '../../common/constants/auth.constants';

const TOKEN_ENCODING = 'base64url';
const TOKEN_HASH_ALGORITHM = 'sha256';
const TOKEN_HASH_ENCODING = 'hex';

/** Случайный токен сессии (256 бит, base64url) — уходит только в cookie. */
export function generateSessionToken(): string {
  return randomBytes(SESSION_TOKEN_BYTES).toString(TOKEN_ENCODING);
}

/**
 * SHA-256 от токена — то, что хранится в `sessions.token_hash`.
 * Соль не нужна: токен случайный и длинный, перебор невозможен; утечка таблицы не даёт войти.
 */
export function hashSessionToken(token: string): string {
  return createHash(TOKEN_HASH_ALGORITHM)
    .update(token)
    .digest(TOKEN_HASH_ENCODING);
}
