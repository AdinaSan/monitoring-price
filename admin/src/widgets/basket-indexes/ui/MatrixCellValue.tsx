import { useTranslation } from "react-i18next";
import { PiValue } from "@/entities/price-index";
import { EMPTY_VALUE } from "@/shared/lib/format-values";
import type { MatrixCell } from "../model/index-matrix";

/** Значение ячейки: PI с покрытием, «не утверждено» (PI ещё не посчитан) или «—» (сети нет в корзине). */
export function MatrixCellValue({ cell }: { cell: MatrixCell }) {
  const { t } = useTranslation();
  if (cell.kind === "value") {
    const { pi, found, total, analog_share } = cell.item;
    return <PiValue pi={pi} found={found} total={total} analogShare={analog_share} />;
  }
  if (cell.kind === "awaiting") {
    return (
      <span className="text-label text-text-secondary">
        <span aria-hidden>{t("indexes.awaiting_mark")}</span>
        <span className="sr-only">{t("indexes.awaiting_aria")}</span>
      </span>
    );
  }
  return (
    <span className="text-text-secondary">
      <span aria-hidden>{EMPTY_VALUE}</span>
      <span className="sr-only">{t("indexes.not_in_basket")}</span>
    </span>
  );
}
