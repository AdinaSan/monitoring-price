import { useEffect, useState } from "react";

/** Текущее время (мс) с обновлением раз в `intervalMs`: для таймеров и относительных подписей. */
export function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
