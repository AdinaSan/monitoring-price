/** Сценарии dev-мока сбора (`VITE_API_MOCK_COLLECTION_SCENARIO`). */
export const COLLECTION_MOCK_SCENARIOS = [
  /** Задания, занятый маркет, второй маркет, ~120 строк в 8 категориях. */
  "normal",
  /** Заданий нет (макет TasksEmpty). */
  "empty",
  /** Первое сохранение каждой строки отвечает 409 `ROW_VERSION_CONFLICT`. */
  "version-conflict",
  /** Первое сохранение отвечает 409 `TASK_NOT_LOCKED_BY_YOU` (блокировка истекла). */
  "lock-lost",
] as const;

export type CollectionMockScenario = (typeof COLLECTION_MOCK_SCENARIOS)[number];
