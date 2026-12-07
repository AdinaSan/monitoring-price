import { MS_PER_MINUTE } from "@/shared/config/constants";

export interface LockTimer {
  /** Минут до автоосвобождения, округление вверх; 0 — блокировка истекла. */
  minutesLeft: number;
  /** Доля оставшегося времени от полной длительности блокировки, 0…1. */
  fraction: number;
  /** Осталось не больше `lock_reminder_minutes`: кольцо краснеет. */
  warn: boolean;
  expired: boolean;
}

/** Состояние кольца времени. Длительность и порог напоминания приходят с сервера (`GET /app/tasks`). */
export function computeLockTimer(
  expiresAt: string,
  now: number,
  durationMinutes: number,
  reminderMinutes: number,
): LockTimer {
  const leftMs = Date.parse(expiresAt) - now;
  const minutesLeft = Math.max(Math.ceil(leftMs / MS_PER_MINUTE), 0);
  return {
    minutesLeft,
    fraction: durationMinutes > 0 ? Math.min(minutesLeft / durationMinutes, 1) : 0,
    warn: minutesLeft <= reminderMinutes,
    expired: leftMs <= 0,
  };
}
