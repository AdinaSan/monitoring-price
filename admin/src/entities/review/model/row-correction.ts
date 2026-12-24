import type { RowHistoryItem } from "@/shared/api";

type HistoryState = Pick<RowHistoryItem, "action" | "row_version">;

/**
 * Принята ли строка с исправленной ценой: офис поправил цену в том же действии, что и принял
 * (в истории у «Цена поправлена» и последнего «Принято» одна версия строки).
 */
export function wasCorrected(items: readonly HistoryState[]): boolean {
  const versionsOf = (action: RowHistoryItem["action"]) =>
    items.filter((item) => item.action === action).map((item) => item.row_version);
  const accepted = versionsOf("accept");
  return accepted.length > 0 && versionsOf("edit").includes(Math.max(...accepted));
}
