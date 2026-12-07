import { createContext, use } from "react";
import type { StreamStatus } from "./event-stream";

/** Состояние потока живых событий; `null` — поток выключен (dev-мок без SSE). */
export const RealtimeStatusContext = createContext<StreamStatus | null>(null);

export function useRealtimeStatus(): StreamStatus | null {
  return use(RealtimeStatusContext);
}
