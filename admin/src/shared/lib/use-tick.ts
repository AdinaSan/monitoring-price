import { useEffect, useState } from "react";

/** Текущее время в мс, обновляемое раз в `intervalMs`: для таймеров («осталось 40 м»), которые не ждут новых данных. */
export function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
