import type { ReactNode } from "react";
import { AuthStatePage, SessionLoadingPage } from "@/pages/auth-state";
import {
  useAppSession,
  useApplyOperatorLanguage,
  useSessionManager,
  type SessionState,
} from "@/entities/session";

type AuthenticatedState = Extract<SessionState, { status: "authenticated" }>;

function AuthenticatedGate({
  state,
  children,
}: {
  state: AuthenticatedState;
  children: ReactNode;
}) {
  const languageReady = useApplyOperatorLanguage(state.session.operator);
  return languageReady ? children : <SessionLoadingPage />;
}

export interface SessionGateProps {
  children: ReactNode;
}

/**
 * Вход по initData перед маршрутами: загрузка → экран-заглушка (не зарегистрирован, доступ отключён,
 * «откройте из бота», «нет связи») или приложение с уже применённым языком профиля.
 */
export function SessionGate({ children }: SessionGateProps) {
  const manager = useSessionManager();
  const state = useAppSession();
  switch (state.status) {
    case "loading":
      return <SessionLoadingPage />;
    case "gate":
      return <AuthStatePage gate={state.gate} onRetry={() => void manager.retry()} />;
    case "authenticated":
      return <AuthenticatedGate state={state}>{children}</AuthenticatedGate>;
  }
}
