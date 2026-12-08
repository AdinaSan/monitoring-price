import { useTranslation } from "react-i18next";
import type { RegionPricesResult } from "@/shared/api";

/** Колонки файла региона: какие распознаны (код SAP, цены) и какие пропущены (не загружаются). */
export function RegionPricesColumns({ columns }: { columns: RegionPricesResult["columns"] }) {
  const { t } = useTranslation();
  return (
    <section aria-label={t("region_prices.columns_title")} className="flex flex-col gap-2">
      <h3 className="text-body-strong">{t("region_prices.columns_title")}</h3>
      <p className="text-label text-text-secondary">
        {t("region_prices.columns_mapped")}:{" "}
        {columns.mapped.length === 0
          ? t("region_prices.columns_none")
          : columns.mapped.map((column) => `${column.letter} · ${column.header}`).join("; ")}
      </p>
      <p className="text-label text-text-secondary">
        {t("region_prices.columns_ignored")}:{" "}
        {columns.ignored.length === 0
          ? t("region_prices.columns_none")
          : columns.ignored.map((column) => `${column.letter} · ${column.header}`).join("; ")}
      </p>
    </section>
  );
}
