import { MS_PER_HOUR, MS_PER_SECOND } from '../time/clock';

/**
 * Сколько живёт ключ `Idempotency-Key`: 7 суток — самый длинный срок сбора волны
 * (`collection_days_month`). Офлайн-очередь Mini App досылает изменения в пределах волны;
 * повтор с ключом старше срока выполняется как новый запрос.
 */
export const IDEMPOTENCY_KEY_TTL_MS = 7 * 24 * MS_PER_HOUR;

/**
 * Через сколько незавершённая запись («запрос выполняется») считается брошенной
 * (процесс упал между захватом ключа и откатом): повтор после этого выполняется заново.
 * Сохранение строки укладывается в 1 с (ТЗ §12), запас — на медленную БД.
 */
export const IDEMPOTENCY_PENDING_STALE_MS = 60 * MS_PER_SECOND;

/** Сколько раз пробовать захватить ключ, если запись удалили между попытками (истекла, брошена). */
export const IDEMPOTENCY_CLAIM_ATTEMPTS = 3;

/** Почему заголовок не принят (`details.reason` ошибки 400 `IDEMPOTENCY_KEY_MISSING`). */
export enum IdempotencyKeyProblem {
  Missing = 'missing',
  InvalidFormat = 'invalid_format',
}
