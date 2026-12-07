import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCollectionApi } from "@/shared/api/collection";
import { ROW_MUTATION_KEY, rowKeys } from "./row-keys";

/**
 * Все строки задания одним ответом (`GET /app/tasks/{id}/rows`, до ~500 — без пагинации, список виртуализируется).
 * При возврате в приложение данные обновляются, но не пока идёт запись: иначе ответ мог бы затереть оптимистичные правки.
 */
export function useTaskRows(taskId: string) {
  const api = useCollectionApi();
  const client = useQueryClient();
  return useQuery({
    queryKey: rowKeys.task(taskId),
    queryFn: () => api.getRows(taskId),
    refetchOnWindowFocus: () => client.isMutating({ mutationKey: ROW_MUTATION_KEY }) === 0,
  });
}
