import { z } from "zod";

/**
 * События SSE оператора (`GET /api/v1/app/events`, контракт `backend/docs/contracts/realtime-events.md`).
 * В OpenAPI поток описан текстом, поэтому формы событий — здесь; zod проверяет каждое сообщение.
 */
export const APP_EVENTS_PATH = "/api/v1/app/events";

const id = z.string().min(1);
const taskRef = z.object({ task_id: id });

/** Имена событий; у всех есть `task_id` — по нему обновляется кэш задания и его строк. */
export const APP_EVENT_NAMES = [
  "row.changed",
  "task.changed",
  "task.locked",
  "task.released",
] as const;
export type AppEventName = (typeof APP_EVENT_NAMES)[number];

export interface AppEvent {
  name: AppEventName;
  taskId: string;
}

/** Разбор сообщения; незнакомое имя или чужая форма — `null` (сообщение пропускается). */
export function parseAppEvent(name: string, data: string): AppEvent | null {
  const known = APP_EVENT_NAMES.find((item) => item === name);
  if (!known) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(data);
  } catch {
    return null;
  }
  const parsed = taskRef.safeParse(raw);
  return parsed.success ? { name: known, taskId: parsed.data.task_id } : null;
}
