import { useMutation, useQueryClient } from "@tanstack/react-query";
import { rowKeys } from "@/entities/sku";
import { taskKeys } from "@/entities/task";
import { useCollectionApi } from "@/shared/api/collection";
import { haptics } from "@/shared/lib/telegram";

/**
 * «Завершить сбор» (`POST /app/tasks/{id}/finish`): маркет «Собрано», блокировка снята, итог уходит в бот.
 * Сводка кладётся в кэш для экрана «Сбор завершён»; строки и список заданий перечитываются.
 */
export function useFinishTask(taskId: string) {
  const api = useCollectionApi();
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.finishTask(taskId),
    onSuccess: async (summary) => {
      haptics.notify("success");
      client.setQueryData(taskKeys.summary(taskId), summary);
      await Promise.all([
        client.invalidateQueries({ queryKey: rowKeys.task(taskId) }),
        client.invalidateQueries({ queryKey: taskKeys.all }),
      ]);
    },
    onError: () => haptics.notify("error"),
  });
}
