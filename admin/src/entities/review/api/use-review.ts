import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminApi,
  type AcceptRowRequest,
  type ReturnRowRequest,
  type ReviewRow,
  type ReviewRowFilter,
} from "@/shared/api";
import { wasCorrected } from "../model/row-correction";

export const reviewKeys = {
  all: ["review"] as const,
  waves: ["review", "waves"] as const,
  stores: (waveId: string) => ["review", "stores", waveId] as const,
  rows: (taskId: string, filter: ReviewRowFilter) => ["review", "rows", taskId, filter] as const,
  history: (rowId: string) => ["review", "history", rowId] as const,
};

/** Сколько последних волн предлагаем в выборе (максимум страницы API). */
const WAVES_LIMIT = 100;

/** Волны для «Проверки», новые первыми (`GET /admin/waves`). */
export function useReviewWaves() {
  return useQuery({
    queryKey: reviewKeys.waves,
    queryFn: () => adminApi.listWaves({ page: 1, page_size: WAVES_LIMIT }),
  });
}

/** Маркеты волны в проверке (`GET /admin/review/stores`). */
export function useReviewStores(waveId: string | null) {
  return useQuery({
    queryKey: reviewKeys.stores(waveId ?? ""),
    queryFn: () => adminApi.listReviewStores({ wave_id: waveId ?? "" }),
    enabled: waveId !== null,
  });
}

/** Строки маркета (`GET /admin/review/stores/{id}/rows`). */
export function useReviewRows(taskId: string | null, filter: ReviewRowFilter) {
  return useQuery({
    queryKey: reviewKeys.rows(taskId ?? "", filter),
    queryFn: () => adminApi.listReviewRows(taskId ?? "", filter),
    enabled: taskId !== null,
  });
}

/** История строки (`GET /admin/rows/{id}/history`). */
export function useRowHistory(rowId: string | null) {
  return useQuery({
    queryKey: reviewKeys.history(rowId ?? ""),
    queryFn: () => adminApi.getRowHistory(rowId ?? ""),
    enabled: rowId !== null,
  });
}

/** Решение по строке не меняется, пока у неё та же версия: перечитывать его незачем. */
const correctionKey = (row: Pick<ReviewRow, "id" | "version">) =>
  ["review-correction", row.id, row.version] as const;

/**
 * Какие из принятых строк приняли с исправленной ценой. В самой строке этого нет, поэтому берём из
 * истории — по одному запросу на версию строки.
 */
export function useRowCorrections(
  rows: readonly Pick<ReviewRow, "id" | "version" | "status">[],
): ReadonlySet<string> {
  const accepted = rows.filter((row) => row.status === "office_checked");
  const results = useQueries({
    queries: accepted.map((row) => ({
      queryKey: correctionKey(row),
      queryFn: async () => wasCorrected((await adminApi.getRowHistory(row.id)).items),
      staleTime: Infinity,
    })),
  });
  return new Set(accepted.filter((_, index) => results[index]?.data).map((row) => row.id));
}

/** После любого действия — перечитать маркеты, строки и историю (статусы и версии меняются вместе). */
function useRefresh() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: reviewKeys.all });
}

export function useAcceptRow() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ rowId, body }: { rowId: string; body: AcceptRowRequest }) =>
      adminApi.acceptRow(rowId, body),
    onSettled: refresh,
  });
}

export function useReturnRow() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ rowId, body }: { rowId: string; body: ReturnRowRequest }) =>
      adminApi.returnRow(rowId, body),
    onSettled: refresh,
  });
}

export function useThankRow() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ rowId, comment }: { rowId: string; comment: string | null }) =>
      adminApi.thankRow(rowId, { comment }),
    onSettled: refresh,
  });
}

export function useAcceptRows() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (items: { row_id: string; version: number }[]) => adminApi.acceptRows({ items }),
    onSettled: refresh,
  });
}

/** Передать или утвердить маркет; `acceptNotMarked` — офис согласен, что часть товаров не отмечена. */
interface FinalAction {
  taskId: string;
  version: number;
  acceptNotMarked?: boolean;
}

export function useSendToApproval() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ taskId, version, acceptNotMarked }: FinalAction) =>
      adminApi.sendToApproval(taskId, version, acceptNotMarked),
    onSettled: refresh,
  });
}

export function useApproveStore() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ taskId, version, acceptNotMarked }: FinalAction) =>
      adminApi.approveStore(taskId, version, acceptNotMarked),
    onSettled: refresh,
  });
}
