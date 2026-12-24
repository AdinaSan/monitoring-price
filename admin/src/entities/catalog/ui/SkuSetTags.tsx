import { StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { SkuSet } from "@/shared/api";

/** Наборы SKU метками; без набора — ничего или прочерк (`empty`). */
export function SkuSetTags({ sets, empty }: { sets: readonly SkuSet[]; empty?: string }) {
  const { t } = useTranslation();
  if (sets.length === 0) {
    return empty === undefined ? null : <span className="text-text-secondary">{empty}</span>;
  }
  return (
    <ul className="flex flex-wrap gap-1" aria-label={t("sku_sets.label")}>
      {sets.map((set) => (
        <li key={set}>
          <StatusTag status="promo" icon={false} className="whitespace-nowrap">
            {t(`sku_sets.name_${set}`)}
          </StatusTag>
        </li>
      ))}
    </ul>
  );
}
