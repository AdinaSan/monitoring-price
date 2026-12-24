import { useTranslation } from "react-i18next";
import { XlsxImportFlow } from "@/features/xlsx-import";
import { ourStoresTabPath } from "@/shared/config/routes";
import { BackLink, PageTitle } from "@/shared/ui";

/** Загрузка «Цен и продаж» — одного файла на все корзины: шаблон, проверка, отчёт по строкам, применение. */
export function SettingsSkuPricingImportPage() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-5">
      <BackLink to={ourStoresTabPath}>{t("sku_pricing.back")}</BackLink>
      <PageTitle size="sub">{t("sku_pricing.title")}</PageTitle>
      <p className="max-w-prose text-body text-text-secondary">{t("sku_pricing.lead")}</p>
      <XlsxImportFlow kind={{ type: "pricing" }} />
    </div>
  );
}
