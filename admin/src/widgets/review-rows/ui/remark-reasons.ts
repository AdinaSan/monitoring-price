import { useTranslation } from "react-i18next";
import type { ReviewRow } from "@/shared/api";
import { useRowFormat } from "./use-row-format";

/** Цена конкурента для сравнения: у аналога и другой фасовки — в пересчёте на нашу, у базара — средняя. */
export function comparablePrice(row: ReviewRow): number | null {
  return row.price_per_our_pack ?? row.bazaar_avg_price ?? row.shelf_price;
}

/** Почему система отметила строку — по одному предложению на предупреждение. */
export function useRemarkReasons(): (row: ReviewRow) => string[] {
  const { t } = useTranslation();
  const format = useRowFormat();
  return (row) => {
    const reasons = row.warnings.map((warning) => {
      if (warning === "price_deviation") {
        return row.deviation_percent === null
          ? t("review_screen.reason_price_deviation_unknown")
          : t("review_screen.reason_price_deviation", { delta: format.delta(row) });
      }
      return t(`review_screen.reason_${warning}`);
    });
    return reasons.length > 0 ? reasons : [t("review_screen.reason_attention")];
  };
}
