import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { rowKeys } from "@/entities/sku";
import { useLockTimer } from "@/entities/task";
import type { AppTask } from "@/shared/api/contracts/collection";
import { useOnline } from "@/shared/lib/network";
import { isLockLost } from "./lock-lost";

/**
 * Сторож блокировки экранов сбора. `lost` — маркет уже не за оператором: экран переводит на «Блокировка
 * истекла». Когда кольцо времени дошло до нуля, строки перечитываются, чтобы сервер подтвердил потерю
 * блокировки (или продлил: активность с другого устройства); без связи потеря считается подтверждённой.
 */
export function useLockGuard(task: AppTask | undefined): { lost: boolean } {
  const client = useQueryClient();
  const online = useOnline();
  const timer = useLockTimer(task?.lock?.expires_at ?? null);
  const expired = timer?.expired === true;
  const taskId = task?.id;

  useEffect(() => {
    if (expired && online && taskId)
      void client.invalidateQueries({ queryKey: rowKeys.task(taskId) });
  }, [expired, online, taskId, client]);

  return { lost: isLockLost(task, expired, online) };
}
