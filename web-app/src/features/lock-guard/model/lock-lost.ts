import { needsTake } from "@/entities/task";
import type { AppTask } from "@/shared/api/contracts/collection";

/**
 * Маркет уже не за оператором: сервер так говорит (истёк, освободил, перехвачен) — или кольцо времени
 * дошло до нуля без связи, и спросить сервер нельзя (макет StateLockOffline).
 */
export function isLockLost(task: AppTask | undefined, expired: boolean, online: boolean): boolean {
  if (task === undefined) return false;
  if (needsTake(task) && task.lock?.is_mine !== true) return true;
  return expired && !online;
}
