import { useSyncExternalStore } from "react";

const TICK_MS = 1000;
const MS_IN_SECOND = 1000;
const SECONDS_IN_MINUTE = 60;

function subscribeToTicks(onTick: () => void): () => void {
  const id = setInterval(onTick, TICK_MS);
  return () => clearInterval(id);
}

function subscribeToNothing(): () => void {
  return () => undefined;
}

function currentSecond(): number {
  return Math.floor(Date.now() / MS_IN_SECOND);
}

/** Сколько секунд осталось до `until`; тикает раз в секунду, `0` — срок вышел или даты нет. */
export function useCountdown(until: Date | null): number {
  const nowSeconds = useSyncExternalStore(
    until ? subscribeToTicks : subscribeToNothing,
    currentSecond,
  );
  if (!until) return 0;
  return Math.max(0, Math.floor(until.getTime() / MS_IN_SECOND) - nowSeconds);
}

/** 840 → «14:00». */
export function formatCountdown(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / SECONDS_IN_MINUTE);
  const seconds = totalSeconds % SECONDS_IN_MINUTE;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
