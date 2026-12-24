import { cn } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { ANY_SET, useSkuSets, type SkuSetFilterValue } from "@/entities/catalog";

interface SkuSetsSummaryProps {
  value: SkuSetFilterValue;
  onChange: (set: SkuSetFilterValue) => void;
}

/** Наборы над списком: сколько SKU и скольким не хватает цены или продаж; нажатие включает фильтр по набору. */
export function SkuSetsSummary({ value, onChange }: SkuSetsSummaryProps) {
  const { t } = useTranslation();
  const { data } = useSkuSets();
  if (!data) return null;
  return (
    <ul className="grid grid-cols-2 gap-2 @3xl:grid-cols-4" aria-label={t("sku_sets.summary")}>
      {data.items.map((item) => {
        const active = value === item.set;
        const gaps = [
          item.without_price_count > 0
            ? t("sku_sets.without_price", { count: item.without_price_count })
            : null,
          item.without_sales_count > 0
            ? t("sku_sets.without_sales", { count: item.without_sales_count })
            : null,
        ].filter((part) => part !== null);
        return (
          <li key={item.set}>
            <button
              type="button"
              aria-pressed={active}
              onClick={() => onChange(active ? ANY_SET : item.set)}
              className={cn(
                "flex h-full min-h-tap w-full flex-col gap-1 rounded-card border border-border p-3 text-left focus-visible:focus-ring",
                active ? "bg-surface-2" : "bg-surface-1 hover:bg-surface-2",
              )}
            >
              <span className="flex w-full flex-wrap items-baseline justify-between gap-x-2">
                <span className="text-body-strong">{t(`sku_sets.name_${item.set}`)}</span>
                <span className="text-label text-text-secondary tnum">
                  {t("sku_sets.skus", { count: item.skus_count })}
                </span>
              </span>
              <span className="text-label text-text-secondary">
                {gaps.length > 0 ? gaps.join(" · ") : t("sku_sets.complete")}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
