import { useTranslation } from "react-i18next";
import { PiValue, type IndexLabels } from "@/entities/price-index";
import type { PiToMedian } from "@/shared/api";

/** PI к медиане рынка по регионам и всего: Σ(наша × Q) / Σ(медиана × Q) по SKU с медианой. */
export function PiToMedianSummary({
  items,
  labels,
}: {
  items: readonly PiToMedian[];
  labels: IndexLabels;
}) {
  const { t } = useTranslation();
  return (
    <ul
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
      aria-label={t("indexes.pi_median_title")}
    >
      {items.map((item) => (
        <li
          key={item.region_id ?? "all"}
          className="flex items-start justify-between gap-3 rounded-card bg-surface-2 p-3"
        >
          <span className="flex flex-col gap-0.5">
            <span className="text-body-strong">
              {item.region_id === null
                ? t("indexes.pi_median_total")
                : labels.region(item.region_id)}
            </span>
            <span className="text-caption text-text-secondary">{t("indexes.pi_median_title")}</span>
          </span>
          <PiValue pi={item.value} found={item.skus_with_median} total={item.skus_total} />
        </li>
      ))}
    </ul>
  );
}
