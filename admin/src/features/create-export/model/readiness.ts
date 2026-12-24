import type { ExportPreview } from "@/shared/api";
import type { ExportScope } from "./export-schema";

export type ExportReadinessState =
  "ready_approved" | "ready_draft" | "empty_approved" | "empty_draft" | "empty_markets";

/** Что получится из выгрузки: сколько маркетов попадёт в файл или почему он был бы пустым. */
export function readinessOf(preview: ExportPreview, scope: ExportScope): ExportReadinessState {
  if (preview.markets_total === 0) return "empty_markets";
  if (scope === "approved") {
    return preview.markets_approved > 0 ? "ready_approved" : "empty_approved";
  }
  return preview.markets_with_prices > 0 ? "ready_draft" : "empty_draft";
}

/** Сколько маркетов попадёт в файл. */
export function marketsInFile(preview: ExportPreview, scope: ExportScope): number {
  return scope === "approved" ? preview.markets_approved : preview.markets_with_prices;
}

/** `empty_waves` — сборов ещё не было, спрашивать у сервера нечего. */
export function isEmptyExport(state: ExportReadinessState | "empty_waves"): boolean {
  return state.startsWith("empty_");
}
