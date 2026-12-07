/** Ключи кэша TanStack Query для заданий. */
export const taskKeys = {
  all: ["tasks"] as const,
  list: () => ["tasks", "list"] as const,
  /** Сводка «Сбор завершён»: кладёт её «Завершить», читает экран сводки (вне `all` — не перечитывается). */
  summary: (taskId: string) => ["task-summary", taskId] as const,
};
