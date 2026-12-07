import { isRecord } from '../../common/utils/is-record';

/** Изменение одного поля: `{ old, new }`. */
export interface FieldChange {
  old: unknown;
  new: unknown;
}

export type AuditDiff = Record<string, unknown>;

/**
 * Ключи, которые никогда не попадают в diff аудита: пароли, хеши, токены.
 * Сравнение без учёта регистра и разделителей: `passwordHash`, `password_hash`, `token_hash`.
 */
const SENSITIVE_KEY_PARTS = ['password', 'token', 'secret', 'hash'] as const;
const KEY_NORMALIZE_PATTERN = /[_\-\s]/g;

export function isSensitiveAuditKey(key: string): boolean {
  const normalized = key.replace(KEY_NORMALIZE_PATTERN, '').toLowerCase();
  return SENSITIVE_KEY_PARTS.some((part) => normalized.includes(part));
}

/** Копия diff без секретов на любом уровне вложенности. */
export function sanitizeAuditDiff(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sanitizeAuditDiff);
  }
  if (!isRecord(value)) {
    return value;
  }
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !isSensitiveAuditKey(key))
      .map(([key, nested]) => [key, sanitizeAuditDiff(nested)]),
  );
}

/**
 * Diff `{ field: { old, new } }` по перечисленным полям; неизменившиеся поля пропускаются.
 * Массивы сравниваются как отсортированные множества (порядок регионов не важен).
 */
export function diffFields<T extends Record<string, unknown>>(
  before: T,
  after: T,
  keys: readonly (keyof T & string)[],
): Record<string, FieldChange> {
  const changes: Record<string, FieldChange> = {};
  for (const key of keys) {
    const oldValue = normalize(before[key]);
    const newValue = normalize(after[key]);
    if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
      changes[key] = { old: oldValue, new: newValue };
    }
  }
  return changes;
}

function normalize(value: unknown): unknown {
  return Array.isArray(value)
    ? value.map((item: unknown) => String(item)).sort()
    : (value ?? null);
}
