import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminApi,
  EXPORT_PENDING,
  type CreateExportRequest,
  type ExportJob,
  type ExportPreviewQuery,
} from "@/shared/api";
import { saveBlob } from "@/shared/lib/download";

export const exportKeys = {
  all: ["exports"] as const,
  preview: (query: ExportPreviewQuery) => ["exports", "preview", query] as const,
};

/** Как часто перечитывать историю, пока хоть одна выгрузка в очереди или собирается. */
const PENDING_POLL_MS = 3_000;

function hasPending(jobs: readonly ExportJob[] | undefined): boolean {
  return jobs?.some((job) => EXPORT_PENDING.includes(job.status)) ?? false;
}

/** История выгрузок (`GET /admin/exports`); пока что-то собирается — опрос раз в несколько секунд. */
export function useExports() {
  return useQuery({
    queryKey: exportKeys.all,
    queryFn: () => adminApi.listExports(),
    refetchInterval: (query) => (hasPending(query.state.data) ? PENDING_POLL_MS : false),
  });
}

/** Что попадёт в файл до его создания (`GET /admin/exports/preview`); без сбора не спрашиваем. */
export function useExportPreview(query: ExportPreviewQuery) {
  return useQuery({
    queryKey: exportKeys.preview(query),
    queryFn: () => adminApi.previewExport(query),
    enabled: query.wave_id !== "",
  });
}

function useRefresh() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: exportKeys.all });
}

export function useCreateExport() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: CreateExportRequest) => adminApi.createExport(body),
    onSettled: refresh,
  });
}

export function useRetryExport() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => adminApi.retryExport(id),
    onSettled: refresh,
  });
}

export function useRevokeExportLinks() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => adminApi.revokeExportLinks(id),
    onSettled: refresh,
  });
}

/** Скачивание готового файла: blob с сервера → сохранение под именем из `Content-Disposition`. */
export function useDownloadExport() {
  return useMutation({
    mutationFn: async (id: string) => {
      const file = await adminApi.downloadExport(id);
      saveBlob(file.blob, file.fileName);
    },
  });
}
