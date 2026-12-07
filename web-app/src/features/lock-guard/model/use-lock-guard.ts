import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { rowKeys } from "@/entities/sku";
import { needsTake, useLockTimer } from "@/entities/task";
import type { AppTask } from "@/shared/api/contracts/collection";

/**
 * Сторож блокировки экранов сбора. `lost` — маркет уже не за оператором (истёк, освободил, перехвачен):
 * экран переводит на «Блокировка истекла». Когда кольцо времени дошло до нуля, строки перечитываются, чтобы
 * сервер подтвердил потерю блокировки (или продлил: активность с другого устройства).
 */
export function useLockGuard(task: AppTask | undefined): { lost: boolean } {
  const client = useQueryClient();
  const timer = useLockTimer(task?.lock?.expires_at ?? null);
  const expired = timer?.expired === true;
  const taskId = task?.id;

  useEffect(() => {
    if (expired && taskId) void client.invalidateQueries({ queryKey: rowKeys.task(taskId) });
  }, [expired, taskId, client]);

  return { lost: task !== undefined && needsTake(task) && task.lock?.is_mine !== true };
}
