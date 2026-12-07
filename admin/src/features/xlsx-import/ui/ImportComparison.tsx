import { useTranslation } from "react-i18next";
import { ComparisonView } from "@/entities/basket";
import type { BasketImportInfo } from "../model/import-view";

/** Сравнение загружаемого состава с активной версией корзины. */
export function ImportComparison({ info }: { info: BasketImportInfo }) {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col gap-3" aria-label={t("xlsx_import.cmp_title")}>
      <h3 className="text-body-strong">{t("xlsx_import.cmp_title")}</h3>
      <p className="text-label text-text-secondary">
        {info.baseVersion
          ? t("xlsx_import.cmp_base", { version: info.baseVersion.version })
          : t("xlsx_import.cmp_no_base")}
      </p>
      <ComparisonView comparison={info.comparison} />
    </section>
  );
}
