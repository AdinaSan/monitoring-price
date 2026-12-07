import type { QueryClient } from "@tanstack/react-query";
import type { AppRow, RowsResponse } from "@/shared/api/contracts/collection";
import { rowKeys } from "./row-keys";

/** Заменяет строку с тем же `id`; чужие строки не трогает. */
export function withRow(data: RowsResponse, row: AppRow): RowsResponse {
  return { ...data, rows: data.rows.map((item) => (item.id === row.id ? row : item)) };
}

export function withRows(data: RowsResponse, rows: readonly AppRow[]): RowsResponse {
  const byId = new Map(rows.map((row) => [row.id, row]));
  return { ...data, rows: data.rows.map((item) => byId.get(item.id) ?? item) };
}

/**
 * Запись продлевает блокировку (контракт, «Блокировка маркета»): сдвигаем `expires_at` у себя,
 * чтобы кольцо времени не показывало устаревший остаток до следующего запроса строк.
 */
export function withLockTouched(data: RowsResponse, now: number): RowsResponse {
  const { lock } = data.task;
  if (!lock?.is_mine) return data;
  // Сервер ставит `expires_at = активность + длительность`, поэтому длительность — их разность.
  const duration = Date.parse(lock.expires_at) - Date.parse(lock.last_activity_at);
  const next = {
    ...lock,
    last_activity_at: new Date(now).toISOString(),
    expires_at: new Date(now + duration).toISOString(),
  };
  return { ...data, task: { ...data.task, lock: next } };
}

export function findRow(data: RowsResponse | undefined, rowId: string): AppRow | undefined {
  return data?.rows.find((row) => row.id === rowId);
}

export function getRowsData(client: QueryClient, taskId: string): RowsResponse | undefined {
  return client.getQueryData<RowsResponse>(rowKeys.task(taskId));
}

/** Применяет изменение к закэшированным строкам задания; без кэша ничего не делает. */
export function updateRowsData(
  client: QueryClient,
  taskId: string,
  update: (data: RowsResponse) => RowsResponse,
): void {
  client.setQueryData<RowsResponse>(rowKeys.task(taskId), (data) => (data ? update(data) : data));
}
