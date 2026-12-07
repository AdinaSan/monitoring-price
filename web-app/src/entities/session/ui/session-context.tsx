import type { ReactNode } from "react";
import type { SessionManager } from "../model/session-manager";
import { SessionManagerContext } from "../model/session-manager-context";

export interface SessionProviderProps {
  manager: SessionManager;
  children: ReactNode;
}

export function SessionProvider({ manager, children }: SessionProviderProps) {
  return <SessionManagerContext value={manager}>{children}</SessionManagerContext>;
}
