import { useSyncExternalStore } from "react";
import type { AppOperator } from "@/shared/api/app";
import { useSessionManager } from "./session-manager-context";

/** Оператор текущей сессии; `null`, пока сессии нет (загрузка, экраны-заглушки). */
export function useOperator(): AppOperator | null {
  const manager = useSessionManager();
  const state = useSyncExternalStore(manager.subscribe, manager.getState);
  return state.status === "authenticated" ? state.session.operator : null;
}
