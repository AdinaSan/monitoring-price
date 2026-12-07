import { addMs } from '../../../common/time/clock';

/** Параметры блокировки входа (из system_parameters). */
export interface LockoutSettings {
  /** Сколько неудачных попыток подряд допускается (5). */
  maxAttempts: number;
  /** На сколько блокируется вход после последней из них, мс (15 мин). */
  lockoutMs: number;
}

/** Состояние счётчика по логину. */
export interface LockState {
  /** Неудачных попыток подряд после последнего успеха или последней блокировки. */
  failedCount: number;
  /** До какого момента вход заблокирован; `null` — не заблокирован. */
  lockedUntil: Date | null;
}

export const INITIAL_LOCK_STATE: LockState = {
  failedCount: 0,
  lockedUntil: null,
};

/**
 * Политика блокировки (BE-1.04), одна для существующих и несуществующих логинов:
 * - каждая неудача увеличивает счётчик;
 * - N-я неудача подряд блокирует вход на lockoutMs и обнуляет счётчик;
 * - попытки во время блокировки не проверяют пароль и не считаются;
 * - успешный вход обнуляет счётчик.
 */
export function isLocked(state: LockState, now: Date): boolean {
  return state.lockedUntil !== null && state.lockedUntil > now;
}

export function afterFailure(
  state: LockState,
  settings: LockoutSettings,
  now: Date,
): LockState {
  const failedCount = state.failedCount + 1;
  if (failedCount >= settings.maxAttempts) {
    return { failedCount: 0, lockedUntil: addMs(now, settings.lockoutMs) };
  }
  return { failedCount, lockedUntil: null };
}

/** Сколько попыток осталось до блокировки (для `details.attempts_left`). */
export function attemptsLeft(
  state: LockState,
  settings: LockoutSettings,
): number {
  return Math.max(settings.maxAttempts - state.failedCount, 0);
}

/**
 * Состояние несуществующего логина по журналу попыток. Такие логины никогда не входят успешно,
 * а попытки во время блокировки пишутся с причиной `locked`, поэтому неудачи с причиной
 * `invalid_credentials` идут сериями по N: каждая N-я начинает блокировку.
 * Итог совпадает с `afterFailure` для существующего пользователя — ответ не выдаёт, есть ли логин.
 */
export function stateFromFailureHistory(
  failures: number,
  lastFailureAt: Date | null,
  settings: LockoutSettings,
): LockState {
  if (failures === 0 || lastFailureAt === null) {
    return INITIAL_LOCK_STATE;
  }
  const failedCount = failures % settings.maxAttempts;
  return failedCount === 0
    ? { failedCount, lockedUntil: addMs(lastFailureAt, settings.lockoutMs) }
    : { failedCount, lockedUntil: null };
}
