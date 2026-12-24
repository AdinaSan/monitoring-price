import { useTranslation } from "react-i18next";
import { HeadingHint, PageTitle } from "@/shared/ui";
import { CompetitorsPanel } from "@/widgets/competitors-panel";

/** Настройки → «Конкуренты»: сети и базары с маркетами внутри. */
export function SettingsCompetitorsPage() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-5">
      <HeadingHint
        title={t("competitors.note_title")}
        heading={<PageTitle size="sub">{t("sections.settings_competitors")}</PageTitle>}
      >
        <p>{t("competitors.note")}</p>
      </HeadingHint>
      <CompetitorsPanel />
    </div>
  );
}
