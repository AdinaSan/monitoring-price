import { useMutation, useQueryClient } from "@tanstack/react-query";
import { rowKeys } from "@/entities/sku";
import { taskKeys } from "@/entities/task";
import { useCollectionApi } from "@/shared/api/collection";
import { haptics } from "@/shared/lib/telegram";

/**
 * Освобождение маркета (`POST /app/tasks/{id}/release`, 204). Данные строк на сервере сохраняются;
 * в кэше строки задания сбрасываются, список заданий перечитывается.
 */
export function useReleaseTask(taskId: string) {
  const api = useCollectionApi();
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.releaseTask(taskId),
    onSuccess: async () => {
      haptics.notify("success");
      client.removeQueries({ queryKey: rowKeys.task(taskId) });
      await client.invalidateQueries({ queryKey: taskKeys.all });
    },
    onError: () => haptics.notify("error"),
  });
}
