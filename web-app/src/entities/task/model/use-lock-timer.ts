import { TIMER_TICK_MS } from "@/shared/config/constants";
import { useNow } from "@/shared/lib/use-now";
import { computeLockTimer, type LockTimer } from "./lock-timer";
import { useLockSettings } from "./use-lock-settings";

/**
 * Кольцо времени до автоосвобождения маркета: тикает по `lock.expires_at`; длительность и порог
 * напоминания приходят с сервера. `null`, пока параметры не загружены или маркет ни за кем не закреплён.
 */
export function useLockTimer(expiresAt: string | null): LockTimer | null {
  const now = useNow(TIMER_TICK_MS);
  const settings = useLockSettings();
  if (!settings || expiresAt === null) return null;
  return computeLockTimer(expiresAt, now, settings.durationMinutes, settings.reminderMinutes);
}
