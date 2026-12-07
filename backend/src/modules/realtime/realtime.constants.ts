/** Имена событий SSE (`event:`), контракт `backend/docs/contracts/realtime-events.md`. */
export enum RealtimeEventName {
  RowChanged = 'row.changed',
  TaskChanged = 'task.changed',
  TaskLocked = 'task.locked',
  TaskReleased = 'task.released',
}

/** Кто слушает поток. */
export enum SseSubjectKind {
  Operator = 'operator',
  Office = 'office',
}

/** Заголовки и формат ответа SSE. */
export const SSE_HEADERS = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-cache, no-transform',
  Connection: 'keep-alive',
  /** nginx: не буферизовать поток. */
  'X-Accel-Buffering': 'no',
} as const;

export const SSE_CONTENT_TYPE = 'text/event-stream';

/** Комментарий-пульс: прокси видят трафик и не рвут соединение. */
export const SSE_PING = ': ping\n\n';
