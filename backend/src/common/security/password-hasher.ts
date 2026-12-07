import { hash, verify, type Options } from '@node-rs/argon2';

/**
 * Параметры argon2id — минимум рекомендаций OWASP (Password Storage Cheat Sheet):
 * 19 MiB памяти, 2 прохода, 1 поток. Алгоритм по умолчанию в @node-rs/argon2 — Argon2id
 * (const enum `Algorithm` нельзя использовать с isolatedModules, поэтому не указываем явно).
 */
export const PASSWORD_HASH_OPTIONS: Readonly<Options> = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

/** Префикс PHC-строки argon2id — по нему проверяем, что хеш нужного алгоритма. */
export const ARGON2ID_HASH_PREFIX = '$argon2id$';

/** Хеш пароля в PHC-формате (`$argon2id$v=19$m=…`), соль генерируется автоматически. */
export function hashPassword(password: string): Promise<string> {
  return hash(password, PASSWORD_HASH_OPTIONS);
}

/** Проверка пароля по хешу; параметры берутся из самой PHC-строки. */
export function verifyPassword(
  passwordHash: string,
  password: string,
): Promise<boolean> {
  return verify(passwordHash, password);
}
