import { cn, StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { isDeviationAlert } from "@/entities/review";
import type { ReviewRow } from "@/shared/api";
import { comparablePrice } from "./remark-reasons";
import { useRowFormat } from "./use-row-format";

/** Что внёс оператор: цена или «Нет в наличии». */
export function RowValue({ row, strong = false }: { row: ReviewRow; strong?: boolean }) {
  const { t } = useTranslation();
  const format = useRowFormat();
  if (row.availability === "oos") {
    return (
      <StatusTag status="variant" icon={false}>
        {t("review_screen.out_of_stock")}
      </StatusTag>
    );
  }
  return (
    <span className={cn("tnum", strong ? "text-item font-bold" : "text-body-strong")}>
      {format.money(comparablePrice(row))}
    </span>
  );
}

/** Сравнение с прошлой ценой словами: «+4,0 % к прошлой» или «как в прошлый раз». */
export function RowDelta({ row }: { row: ReviewRow }) {
  const { t } = useTranslation();
  const format = useRowFormat();
  if (row.availability === "oos" || row.deviation_percent === null) return null;
  return (
    <span
      className={cn(
        "text-label tnum",
        isDeviationAlert(row) ? "text-delta-up" : "text-text-secondary",
      )}
    >
      {row.deviation_percent === 0
        ? t("review_screen.same_as_last")
        : t("review_screen.vs_last", { delta: format.delta(row) })}
    </span>
  );
}
