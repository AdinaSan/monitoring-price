import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCollectionApi } from "@/shared/api/collection";
import type { AppRow, MarkActualBody, MarkActualResponse } from "@/shared/api/contracts/collection";
import { createIdempotencyKey } from "@/shared/lib/idempotency";
import { haptics } from "@/shared/lib/telegram";
import { applyActual } from "./row-draft";
import { getRowsData, updateRowsData, withLockTouched, withRows } from "./row-cache";
import { ROW_MUTATION_KEY, rowKeys } from "./row-keys";
import { hasPreviousPrice, isNotMarked } from "./row-state";

interface MarkActualVariables {
  body: MarkActualBody;
  idempotencyKey: string;
}

interface MarkActualContext {
  /** Строки до оптимистичной правки: их возвращаем при ошибке и для пропущенных сервером. */
  previous: AppRow[];
}

/** Какие строки сервер отметит по телу запроса (те же правила пропуска, что в контракте). */
function predictTargets(rows: readonly AppRow[], body: MarkActualBody): AppRow[] {
  if ("row_ids" in body) {
    const ids = new Set(body.row_ids);
    return rows.filter(
      (row) => ids.has(row.id) && row.status !== "office_checked" && hasPreviousPrice(row),
    );
  }
  return rows.filter(
    (row) =>
      row.category_id === body.category_id &&
      isNotMarked(row) &&
      row.editable &&
      hasPreviousPrice(row),
  );
}

/**
 * «✓ Актуально» (`POST /app/rows/actual`): одна строка или «Остальные N» категории. Строки меняются
 * оптимистично, ответ сервера уточняет версии, а пропущенные строки (`skipped`) возвращаются к прежнему виду.
 * `mutateAsync` отдаёт ответ: экран показывает, сколько строк пропущено.
 */
export function useMarkActual(taskId: string) {
  const api = useCollectionApi();
  const client = useQueryClient();

  const mutation = useMutation<MarkActualResponse, Error, MarkActualVariables, MarkActualContext>({
    mutationKey: ROW_MUTATION_KEY,
    mutationFn: ({ body, idempotencyKey }) => api.markActual(body, idempotencyKey),
    onMutate: async ({ body }) => {
      await client.cancelQueries({ queryKey: rowKeys.task(taskId) });
      const data = getRowsData(client, taskId);
      const previous = data ? predictTargets(data.rows, body) : [];
      updateRowsData(client, taskId, (current) => withRows(current, previous.map(applyActual)));
      return { previous };
    },
    onSuccess: (response, _variables, context) => {
      const skipped = new Set(response.skipped.map((item) => item.id));
      const versions = new Map(response.updated.map((item) => [item.id, item.version]));
      updateRowsData(client, taskId, (current) => {
        const reverted = withRows(
          current,
          context.previous.filter((row) => skipped.has(row.id)),
        );
        const confirmed = reverted.rows.map((row) => {
          const version = versions.get(row.id);
          return version === undefined ? row : { ...row, version };
        });
        return withLockTouched({ ...reverted, rows: confirmed }, Date.now());
      });
      haptics.notify("success");
    },
    onError: (_error, _variables, context) => {
      if (context) updateRowsData(client, taskId, (current) => withRows(current, context.previous));
      haptics.notify("error");
    },
  });

  return {
    isPending: mutation.isPending,
    /** Отмечает строки «Актуально»; ключ идемпотентности создаётся на каждое нажатие. */
    markActual: (body: MarkActualBody) =>
      mutation.mutateAsync({ body, idempotencyKey: createIdempotencyKey() }),
  };
}
