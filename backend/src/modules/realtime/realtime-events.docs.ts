/** Описания SSE для Swagger (контракт `backend/docs/contracts/realtime-events.md`). */
const EVENTS = [
  '`row.changed` — `{task_id, row_id, status, version}`;',
  '`task.changed` — `{task_id, wave_id, status}`;',
  '`task.locked` — `{task_id, wave_id, expires_at, locked_by_name}`;',
  '`task.released` — `{task_id, wave_id, reason}` (`released`, `expired`, `unlocked_by_office`, `operator_disabled`, `wave_closed`, `finished`).',
].join('\n- ');

const COMMON = `Поток \`text/event-stream\`: сначала комментарий \`: connected\`, затем события и комментарий-пульс \`: ping\` каждые \`SSE_PING_INTERVAL_MS\` (25 с). Возобновления по \`Last-Event-ID\` нет: после переподключения клиент перезапрашивает данные. Между инстансами события идут через Redis pub/sub; без Redis — в пределах процесса.

События:
- ${EVENTS}`;

export const REALTIME_DOCS = {
  app: `Живые события оператора (BE-3.10). Приходят события по моим заданиям (назначен или держу блокировку), а \`task.locked\` / \`task.released\` свободных маркетов — по всему моему региону (кнопка «Занят»).\n\n${COMMON}`,
  admin: `Живые события офиса (BE-3.10): все события заданий в регионах сотрудника (суперадмин — все регионы). Доступно любой офисной роли.\n\n${COMMON}`,
} as const;
