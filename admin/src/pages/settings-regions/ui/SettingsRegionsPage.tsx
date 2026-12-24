import { useTranslation } from "react-i18next";
import { PageTitle } from "@/shared/ui";
import { RegionsPanel } from "@/widgets/regions-panel";

/** Настройки → «Регионы и города». */
export function SettingsRegionsPage() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-5">
      <PageTitle size="sub">{t("sections.settings_regions")}</PageTitle>
      <RegionsPanel />
    </div>
  );
}
