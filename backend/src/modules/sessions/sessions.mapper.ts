import type { SessionView } from './dto/sessions.dto';
import type { SessionRow } from './sessions.repository';
import { describeDevice } from './user-agent';

export function toSessionView(
  row: SessionRow,
  currentSessionId: string,
): SessionView {
  return {
    id: row.id,
    current: row.id === currentSessionId,
    ...describeDevice(row.userAgent),
    user_agent: row.userAgent,
    ip: row.ip,
    remember: row.rememberMe,
    created_at: row.createdAt.toISOString(),
    last_seen_at: row.lastSeenAt.toISOString(),
    expires_at: row.expiresAt.toISOString(),
  };
}
