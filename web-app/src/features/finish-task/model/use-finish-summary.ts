import { skipToken, useQuery } from "@tanstack/react-query";
import { taskKeys } from "@/entities/task";
import type { FinishSummary } from "@/shared/api/contracts/collection";

/**
 * Сводка последнего «Завершить» из кэша. Сам экран сводки ничего не отправляет: повторный `finish` —
 * действие, а не чтение. Нет сводки (перезагрузка страницы) — `undefined`.
 */
export function useFinishSummary(taskId: string): FinishSummary | undefined {
  return useQuery<FinishSummary>({
    queryKey: taskKeys.summary(taskId),
    queryFn: skipToken,
    staleTime: Infinity,
  }).data;
}
