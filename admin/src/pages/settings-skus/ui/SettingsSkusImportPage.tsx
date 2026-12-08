import { useTranslation } from "react-i18next";
import { XlsxImportFlow } from "@/features/xlsx-import";
import { ROUTES } from "@/shared/config/routes";
import { BackLink, PageTitle } from "@/shared/ui";

/** Загрузка справочника SKU из xlsx (AD-2.04): шаблон, проверка, отчёт по строкам, применение. */
export function SettingsSkusImportPage() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-5">
      <BackLink to={ROUTES.settingsSkus}>{t("xlsx_import.back_catalog")}</BackLink>
      <PageTitle size="sub">{t("xlsx_import.title_sku")}</PageTitle>
      <p className="max-w-prose text-body text-text-secondary">{t("xlsx_import.lead_sku")}</p>
      <XlsxImportFlow kind={{ type: "sku" }} />
    </div>
  );
}
