/** Префикс параметра запуска «открыть задание» — как у бота (`bot/app/keyboards/open_tasks.py`). */
const TASK_PREFIX = "task_";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Id задания из `startapp=task_<uuid>`; иначе `null` — открываем «Мои задания». */
export function taskIdFromStartParam(param: string | undefined): string | null {
  if (param?.startsWith(TASK_PREFIX) !== true) return null;
  const id = param.slice(TASK_PREFIX.length);
  return UUID.test(id) ? id : null;
}
