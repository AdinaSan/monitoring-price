import { appIcons, Icon } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { XlsxImportFlow } from "@/features/xlsx-import";
import { ROUTES } from "@/shared/config/routes";
import { PageTitle } from "@/shared/ui";

/** Загрузка справочника SKU из xlsx (AD-2.04): шаблон, проверка, отчёт по строкам, применение. */
export function SettingsSkusImportPage() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-5">
      <Link
        to={ROUTES.settingsSkus}
        className="inline-flex min-h-tap items-center gap-1 self-start text-body-strong focus-visible:focus-ring"
      >
        <Icon icon={appIcons.chevronLeft} />
        {t("xlsx_import.back_catalog")}
      </Link>
      <PageTitle>{t("xlsx_import.title_sku")}</PageTitle>
      <p className="max-w-prose text-body text-text-secondary">{t("xlsx_import.lead_sku")}</p>
      <XlsxImportFlow kind={{ type: "sku" }} />
    </div>
  );
}
