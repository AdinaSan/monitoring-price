import type { Session } from "@/shared/api";

/** «Chrome · macOS»; если сервер не распознал устройство — `null` (экран подставит текст из словаря). */
export function deviceLabel(session: Session): string | null {
  const parts = [session.browser, session.os].filter((part) => part !== null && part !== "");
  return parts.length > 0 ? parts.join(" · ") : null;
}
