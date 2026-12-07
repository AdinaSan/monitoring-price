import type { AppSession, RevokedContact } from "@/shared/api/app";

/** Причина, по которой вместо приложения показывается экран-заглушка входа. */
export type SessionGate =
  | { kind: "not-registered" }
  | { kind: "revoked"; contact: RevokedContact | null }
  /** initData не принят или повторный вход получил 401: «Откройте Mini App заново из бота». */
  | { kind: "reopen" }
  /** Нет связи при входе: экран с кнопкой «Повторить». */
  | { kind: "network" };

export type SessionState =
  | { status: "loading" }
  | { status: "authenticated"; session: AppSession }
  | { status: "gate"; gate: SessionGate };

/** Защищённый запрос вызван, когда сессии нет (показан экран-заглушка). */
export class SessionUnavailableError extends Error {
  constructor() {
    super("Session is not available");
    this.name = "SessionUnavailableError";
  }
}
