import { useTranslation } from "react-i18next";
import { PageTitle } from "@/shared/ui";
import { CompetitorsPanel } from "@/widgets/competitors-panel";

/** Настройки → «Конкуренты»: сети и базары с маркетами внутри. */
export function SettingsCompetitorsPage() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-5">
      <PageTitle size="sub">{t("sections.settings_competitors")}</PageTitle>
      <CompetitorsPanel />
    </div>
  );
}
