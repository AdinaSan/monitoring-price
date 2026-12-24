import { useTranslation } from "react-i18next";
import { XlsxImportFlow } from "@/features/xlsx-import";
import { ROUTES } from "@/shared/config/routes";
import { BackLink, PageTitle } from "@/shared/ui";

/** Загрузка конкурентов и маркетов из xlsx: шаблон, проверка, что добавится, применение. */
export function SettingsCompetitorsImportPage() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-5">
      <BackLink to={ROUTES.settingsCompetitors}>{t("competitors.import_back")}</BackLink>
      <PageTitle size="sub">{t("competitors.import_title")}</PageTitle>
      <p className="max-w-prose text-body text-text-secondary">{t("competitors.import_lead")}</p>
      <XlsxImportFlow kind={{ type: "competitor" }} />
    </div>
  );
}
