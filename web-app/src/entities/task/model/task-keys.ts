/** Ключи кэша TanStack Query для заданий. */
export const taskKeys = {
  all: ["tasks"] as const,
  list: () => ["tasks", "list"] as const,
};
