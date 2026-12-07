import { rowStatusLabelKey } from "@pm/i18n";
import { cn, StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { isDeviationAlert, ROW_TAG } from "@/entities/review";
import type { ReviewRow } from "@/shared/api";
import { useRowFormat } from "./use-row-format";

/** Статус строки и предупреждение. */
export function RowTags({ row }: { row: ReviewRow }) {
  const { t } = useTranslation();
  return (
    <span className="flex flex-wrap gap-1">
      <StatusTag status={ROW_TAG[row.status]}>{t(rowStatusLabelKey(row.status))}</StatusTag>
      {row.warnings.length > 0 && row.status !== "attention" ? (
        <StatusTag status="warning">{t("row_status.attention")}</StatusTag>
      ) : null}
    </span>
  );
}

export function DeltaText({ row }: { row: ReviewRow }) {
  const format = useRowFormat();
  return (
    <span className={cn("tnum", isDeviationAlert(row) ? "text-delta-up" : "text-text-secondary")}>
      {format.delta(row)}
    </span>
  );
}
