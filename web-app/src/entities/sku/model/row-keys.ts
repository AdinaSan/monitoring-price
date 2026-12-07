/** Ключи кэша строк и ключ мутаций записи (по нему отличаем «идёт сохранение»). */
export const rowKeys = {
  task: (taskId: string) => ["rows", taskId] as const,
};

export const ROW_MUTATION_KEY = ["row-write"] as const;
