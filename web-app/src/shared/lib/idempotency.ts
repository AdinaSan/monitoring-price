/** Новый ключ `Idempotency-Key` (uuid) для одного изменения; повтор того же изменения шлёт тот же ключ. */
export function createIdempotencyKey(): string {
  return crypto.randomUUID();
}
