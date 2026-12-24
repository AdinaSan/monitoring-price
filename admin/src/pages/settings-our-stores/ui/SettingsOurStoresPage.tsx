import { useTranslation } from "react-i18next";
import { PageTitle } from "@/shared/ui";
import { OurStoresPanel } from "@/widgets/our-stores-panel";

/** Настройки → «Наши магазины». */
export function SettingsOurStoresPage() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-5">
      <PageTitle size="sub">{t("sections.settings_our_stores")}</PageTitle>
      <OurStoresPanel />
    </div>
  );
}
