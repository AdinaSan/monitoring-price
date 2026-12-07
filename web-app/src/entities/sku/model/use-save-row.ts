import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCollectionApi, hasCollectionCode, readErrorDetails } from "@/shared/api/collection";
import {
  COLLECTION_ERROR,
  versionConflictDetailsSchema,
  type AppRow,
} from "@/shared/api/contracts/collection";
import { NetworkError } from "@pm/api-client";
import { haptics } from "@/shared/lib/telegram";
import { applyDraft, toPatchBody, type RowDraft } from "./row-draft";
import { findRow, getRowsData, updateRowsData, withLockTouched, withRow } from "./row-cache";
import { ROW_MUTATION_KEY, rowKeys } from "./row-keys";
import { dropQueuedRow, enqueueRowChange } from "./row-queue";

/** Итог сохранения: строка с сервера или черновик, отложенный в очередь телефона (нет связи). */
export interface SaveRowResult {
  row: AppRow;
  queued: boolean;
}

export interface SaveRowVariables {
  rowId: string;
  draft: RowDraft;
  /** `Idempotency-Key` этого изменения: повтор того же изменения шлёт тот же ключ. */
  idempotencyKey: string;
}

interface SaveRowContext {
  previous: AppRow | undefined;
}

/**
 * Сохранение строки (`PATCH /app/rows/{id}`): оптимистичное обновление кэша, откат при ошибке.
 * Версия берётся из кэша в момент отправки, поэтому подряд идущие сохранения одной строки не конфликтуют сами с собой.
 * 409 `ROW_VERSION_CONFLICT` заменяет строку актуальной с сервера; остальные ошибки возвращают прежнюю строку.
 */
export function useSaveRow(taskId: string) {
  const api = useCollectionApi();
  const client = useQueryClient();

  return useMutation<SaveRowResult, Error, SaveRowVariables, SaveRowContext>({
    mutationKey: ROW_MUTATION_KEY,
    // Без связи мутация не ставится на паузу: правка сразу уходит в очередь телефона (WA-4.05).
    networkMode: "always",
    mutationFn: async ({ rowId, draft, idempotencyKey }) => {
      const row = findRow(getRowsData(client, taskId), rowId);
      if (!row) throw new Error("Row is not loaded");
      const change = toPatchBody(draft, row.version);
      const queue = async (): Promise<SaveRowResult> => {
        await enqueueRowChange({ taskId, row, change, key: idempotencyKey });
        return { row: applyDraft(row, draft), queued: true };
      };
      if (!navigator.onLine) return queue();
      try {
        const saved = await api.patchRow(rowId, change, idempotencyKey);
        await dropQueuedRow(rowId);
        return { row: saved, queued: false };
      } catch (error) {
        // Связь пропала на лету: правка не теряется, уйдёт пакетом, когда сеть вернётся.
        if (error instanceof NetworkError) return queue();
        throw error;
      }
    },
    onMutate: async ({ rowId, draft }) => {
      await client.cancelQueries({ queryKey: rowKeys.task(taskId) });
      const previous = findRow(getRowsData(client, taskId), rowId);
      if (previous)
        updateRowsData(client, taskId, (data) => withRow(data, applyDraft(previous, draft)));
      return { previous };
    },
    onSuccess: ({ row, queued }) => {
      if (queued) {
        updateRowsData(client, taskId, (data) => withRow(data, row));
        haptics.impact("light");
        return;
      }
      updateRowsData(client, taskId, (data) => withLockTouched(withRow(data, row), Date.now()));
      haptics.notify(row.warnings.length > 0 ? "warning" : "success");
    },
    onError: (error, _variables, context) => {
      if (hasCollectionCode(error, COLLECTION_ERROR.ROW_VERSION_CONFLICT)) {
        const details = readErrorDetails(error, versionConflictDetailsSchema);
        if (details) updateRowsData(client, taskId, (data) => withRow(data, details.row));
        else void client.invalidateQueries({ queryKey: rowKeys.task(taskId) });
        haptics.notify("warning");
        return;
      }
      const previous = context?.previous;
      if (previous) updateRowsData(client, taskId, (data) => withRow(data, previous));
      if (
        hasCollectionCode(error, COLLECTION_ERROR.ROW_LOCKED_BY_OFFICE) ||
        hasCollectionCode(error, COLLECTION_ERROR.TASK_NOT_LOCKED_BY_YOU)
      ) {
        void client.invalidateQueries({ queryKey: rowKeys.task(taskId) });
      }
      haptics.notify("error");
    },
  });
}
