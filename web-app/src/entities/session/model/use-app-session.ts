import { useEffect, useSyncExternalStore } from "react";
import { useSessionManager } from "./session-manager-context";
import type { SessionState } from "./types";

/**
 * Загрузка сессии: при монтировании входит по initData и отдаёт текущее состояние
 * (loading → authenticated | gate). Маршруты рендерятся только в `authenticated`.
 */
export function useAppSession(): SessionState {
  const manager = useSessionManager();
  useEffect(() => {
    void manager.start();
  }, [manager]);
  return useSyncExternalStore(manager.subscribe, manager.getState);
}
