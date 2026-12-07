import { createContext, use } from "react";
import type { SessionManager } from "./session-manager";

export const SessionManagerContext = createContext<SessionManager | null>(null);

export function useSessionManager(): SessionManager {
  const manager = use(SessionManagerContext);
  if (!manager) throw new Error("useSessionManager must be used inside <SessionProvider>");
  return manager;
}
