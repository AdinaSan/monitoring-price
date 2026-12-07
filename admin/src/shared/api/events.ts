import { z } from "zod";

/**
 * События SSE офиса (`GET /api/v1/admin/events`, контракт `backend/docs/contracts/realtime-events.md`).
 * В OpenAPI поток описан текстом, поэтому формы событий — здесь, zod проверяет каждое сообщение.
 */
export const ADMIN_EVENTS_PATH = "/api/v1/admin/events";

export const REALTIME_EVENT = {
  ROW_CHANGED: "row.changed",
  TASK_CHANGED: "task.changed",
  TASK_LOCKED: "task.locked",
  TASK_RELEASED: "task.released",
} as const;
export type RealtimeEventName = (typeof REALTIME_EVENT)[keyof typeof REALTIME_EVENT];
export const REALTIME_EVENT_NAMES: readonly RealtimeEventName[] = Object.values(REALTIME_EVENT);

const id = z.string().min(1);

export const realtimeEventSchemas = {
  [REALTIME_EVENT.ROW_CHANGED]: z.object({
    task_id: id,
    row_id: id,
    status: z.string(),
    version: z.number().int(),
  }),
  [REALTIME_EVENT.TASK_CHANGED]: z.object({ task_id: id, wave_id: id, status: z.string() }),
  [REALTIME_EVENT.TASK_LOCKED]: z.object({
    task_id: id,
    wave_id: id,
    expires_at: z.string(),
    locked_by_name: z.string().nullable(),
  }),
  [REALTIME_EVENT.TASK_RELEASED]: z.object({ task_id: id, wave_id: id, reason: z.string() }),
} as const;

export interface RealtimeEvent {
  name: RealtimeEventName;
  taskId: string;
}

/** Разбор сообщения: имя известно, `data` — JSON по схеме события; иначе `null` (сообщение игнорируется). */
export function parseRealtimeEvent(name: string, data: string): RealtimeEvent | null {
  const known = REALTIME_EVENT_NAMES.find((item) => item === name);
  if (!known) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(data);
  } catch {
    return null;
  }
  const parsed = realtimeEventSchemas[known].safeParse(raw);
  return parsed.success ? { name: known, taskId: parsed.data.task_id } : null;
}
