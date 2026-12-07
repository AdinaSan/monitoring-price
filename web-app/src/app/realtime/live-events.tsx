import { useLiveEvents } from "./use-live-events";

/** Подписка на живые события на время работы с экранами (внутри сессии). */
export function LiveEvents() {
  useLiveEvents();
  return null;
}
