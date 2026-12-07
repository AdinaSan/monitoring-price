import { useQuery } from "@tanstack/react-query";
import { useCollectionApi } from "@/shared/api/collection";
import { taskKeys } from "./task-keys";

export interface LockSettings {
  durationMinutes: number;
  reminderMinutes: number;
}

/**
 * Параметры блокировки из `GET /app/tasks` (`lock_timeout_minutes` на бэкенде). Читает кэш списка заданий
 * и запрашивает его, только если экран открыт глубокой ссылкой и кэша ещё нет.
 */
export function useLockSettings(): LockSettings | null {
  const api = useCollectionApi();
  const { data } = useQuery({
    queryKey: taskKeys.list(),
    queryFn: () => api.getTasks(),
    staleTime: Infinity,
    select: (tasks): LockSettings => ({
      durationMinutes: tasks.lock_duration_minutes,
      reminderMinutes: tasks.lock_reminder_minutes,
    }),
  });
  return data ?? null;
}
