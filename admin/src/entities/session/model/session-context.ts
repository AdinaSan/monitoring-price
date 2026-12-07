import { createContext, use } from "react";
import type { Me } from "@/shared/api";

export const SessionContext = createContext<Me | null>(null);

/** Текущий пользователь; доступен только внутри `RequireAuth`. */
export function useSession(): Me {
  const me = use(SessionContext);
  if (!me) throw new Error("useSession вызван вне RequireAuth");
  return me;
}
