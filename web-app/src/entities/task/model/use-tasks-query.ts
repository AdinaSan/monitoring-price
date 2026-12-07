import { useQuery } from "@tanstack/react-query";
import { useCollectionApi } from "@/shared/api/collection";
import { taskKeys } from "./task-keys";

/**
 * Мои и свободные задания (`GET /app/tasks`). Данные о блокировках быстро устаревают, поэтому
 * список перезапрашивается при каждом входе на экран и при возврате в приложение (фокус окна).
 */
export function useTasksQuery() {
  const api = useCollectionApi();
  return useQuery({
    queryKey: taskKeys.list(),
    queryFn: () => api.getTasks(),
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
}
