import type { Session } from "../types";
import type { MockContext } from "./context";

const MS_IN_HOUR = 60 * 60 * 1000;
const SESSION_TTL_HOURS = 12;

interface DeviceInfo {
  browser: string;
  os: string;
  ip: string;
  hoursAgo: number;
}

/** Другие устройства, которые мок «уже знает» у пользователя: чтобы список сеансов не был пустым. */
const OTHER_DEVICES: readonly DeviceInfo[] = [
  { browser: "Safari", os: "iOS", ip: "10.0.1.42", hoursAgo: 20 },
  { browser: "Firefox", os: "Windows", ip: "10.0.2.7", hoursAgo: 72 },
];

function buildSession(ctx: MockContext, device: DeviceInfo, current: boolean): Session {
  const seen = ctx.now() - device.hoursAgo * MS_IN_HOUR;
  return {
    id: ctx.nextId(),
    current,
    browser: device.browser,
    os: device.os,
    user_agent: `${device.browser} / ${device.os}`,
    ip: device.ip,
    remember: false,
    created_at: new Date(seen).toISOString(),
    last_seen_at: new Date(seen).toISOString(),
    expires_at: new Date(seen + SESSION_TTL_HOURS * MS_IN_HOUR).toISOString(),
  };
}

/** Создаёт текущий сеанс пользователя; при первом входе добавляет демо-сеансы на других устройствах. */
export function startSession(ctx: MockContext, userId: string): void {
  const hasOthers = ctx.sessions.some((item) => item.userId === userId);
  if (!hasOthers) {
    for (const device of OTHER_DEVICES) {
      ctx.sessions.push({ userId, session: buildSession(ctx, device, false) });
    }
  }
  const current = buildSession(
    ctx,
    { browser: "Chrome", os: "macOS", ip: "10.0.0.15", hoursAgo: 0 },
    true,
  );
  ctx.sessions.push({ userId, session: current });
  ctx.currentSessionId = current.id;
}
