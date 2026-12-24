import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import type { ImportRowFilter } from "@/shared/api";
import type { ImportKind, ImportView } from "../model/import-view";
import { importAdapter, type UploadFields } from "./import-adapter";

export const IMPORT_PAGE_SIZE = 20;
const REPORT_STALE_MS = 30_000;

const reportKey = (kind: ImportKind, id: string, filter: ImportRowFilter, page: number) =>
  ["xlsx-import", kind, id, filter, page] as const;

/** Страница отчёта загрузки: пока идёт смена фильтра или страницы, остаётся прежняя. */
export function useImportReport(
  kind: ImportKind,
  importId: string | null,
  filter: ImportRowFilter,
  page: number,
) {
  const adapter = useMemo(() => importAdapter(kind), [kind]);
  return useQuery({
    queryKey: reportKey(kind, importId ?? "", filter, page),
    queryFn: () => adapter.get(importId ?? "", { page, pageSize: IMPORT_PAGE_SIZE, filter }),
    enabled: importId !== null,
    placeholderData: keepPreviousData,
    staleTime: REPORT_STALE_MS,
  });
}

/** Загрузка файла: ответ — первая страница отчёта, кладём её в кэш. */
export function useUploadImport(kind: ImportKind) {
  const client = useQueryClient();
  const adapter = useMemo(() => importAdapter(kind), [kind]);
  return useMutation<ImportView, Error, { file: File; fields: UploadFields }>({
    mutationFn: ({ file, fields }) => adapter.upload(file, fields),
    onSuccess: (view) => client.setQueryData(reportKey(kind, view.id, "all", 1), view),
  });
}

/** Применение: после успеха обновляются справочники, корзины, версии, цены и продажи. */
export function useApplyImport(kind: ImportKind) {
  const client = useQueryClient();
  const adapter = useMemo(() => importAdapter(kind), [kind]);
  return useMutation<ImportView, Error, string>({
    mutationFn: (importId) => adapter.apply(importId),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["baskets"] });
      void client.invalidateQueries({ queryKey: ["catalog"] });
      void client.invalidateQueries({ queryKey: ["indexes"] });
      void client.invalidateQueries({ queryKey: ["sku-pricing"] });
      void client.invalidateQueries({ queryKey: ["locations"] });
    },
  });
}

export function useDiscardImport(kind: ImportKind) {
  const adapter = useMemo(() => importAdapter(kind), [kind]);
  return useMutation({ mutationFn: (importId: string) => adapter.discard(importId) });
}
