import { createHash } from 'node:crypto';
import { isRecord } from '../utils/is-record';

const HASH_ALGORITHM = 'sha256';
const HASH_ENCODING = 'hex';

/** JSON с ключами объектов по алфавиту: `{a, b}` и `{b, a}` дают одну строку. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(',')}]`;
  }
  if (isRecord(value)) {
    const entries = Object.keys(value)
      .filter((key) => value[key] !== undefined)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`);
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

/**
 * Отпечаток запроса для `idempotency_keys.request_hash`: метод, путь и тело (канонический JSON).
 * Тот же ключ с другим отпечатком — 422 `IDEMPOTENCY_KEY_REUSED`.
 */
export function requestFingerprint(
  method: string,
  path: string,
  body: unknown,
): string {
  return createHash(HASH_ALGORITHM)
    .update(`${method.toUpperCase()} ${path}\n${canonicalJson(body)}`)
    .digest(HASH_ENCODING);
}
