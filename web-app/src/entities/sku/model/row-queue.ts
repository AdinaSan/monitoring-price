import type { AppRow, PatchRowBody } from "@/shared/api/contracts/collection";
import { offlineDb, type QueuedRowChange } from "@/shared/lib/offline-db";

/** Пакет `POST /app/sync/rows` — как предел сервера (`OFFLINE_SYNC_MAX_ITEMS`). */
export const SYNC_BATCH_SIZE = 100;

/**
 * Правка строки без связи (WA-4.05): в очереди одна запись на строку — последняя правка заменяет
 * прежнюю (версия та же, что видел телефон).
 */
export async function enqueueRowChange(input: {
  taskId: string;
  row: AppRow;
  change: PatchRowBody;
  key: string;
}): Promise<void> {
  await offlineDb.transaction("rw", offlineDb.rows, async () => {
    await offlineDb.rows.where("rowId").equals(input.row.id).delete();
    await offlineDb.rows.add({
      key: input.key,
      taskId: input.taskId,
      rowId: input.row.id,
      skuName: input.row.sku.name,
      savedAt: new Date().toISOString(),
      change: input.change,
      createdAt: Date.now(),
    });
  });
}

/** Строку сохранили по сети — прежняя правка из очереди больше не нужна. */
export async function dropQueuedRow(rowId: string): Promise<void> {
  await offlineDb.rows.where("rowId").equals(rowId).delete();
}

/** Самые старые правки для отправки одним пакетом. */
export function nextRowBatch(): Promise<QueuedRowChange[]> {
  return offlineDb.rows.orderBy("createdAt").limit(SYNC_BATCH_SIZE).toArray();
}

/** Убрать отправленную правку; если строку за это время снова изменили (новый ключ) — оставить. */
export async function removeRowChange(key: string): Promise<void> {
  await offlineDb.rows.delete(key);
}

export function countQueuedRows(): Promise<number> {
  return offlineDb.rows.count();
}

/** Правки одного задания, ещё не дошедшие до сервера. */
export function countQueuedTaskRows(taskId: string): Promise<number> {
  return offlineDb.rows.where("taskId").equals(taskId).count();
}
