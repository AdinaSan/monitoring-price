import { countTaskSending } from "@/entities/photo";
import { countQueuedTaskRows } from "@/entities/sku";
import { useOnline } from "@/shared/lib/network";
import { useLiveQuery } from "@/shared/lib/offline-db";

/** Можно ли завершать: сводка сервера должна учесть всё, что ещё лежит на телефоне. */
export type FinishReadiness = "ready" | "offline" | "sending";

export function useFinishReadiness(taskId: string): FinishReadiness {
  const online = useOnline();
  const rows = useLiveQuery(() => countQueuedTaskRows(taskId), [taskId]) ?? 0;
  const photos = useLiveQuery(() => countTaskSending(taskId), [taskId]) ?? 0;
  if (!online) return "offline";
  return rows + photos > 0 ? "sending" : "ready";
}
