import { useIsCompact } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { ROUTES } from "@/shared/config/routes";
import { PageTitle, Redirect } from "@/shared/ui";
import { SettingsSectionList, useSettingsSections } from "@/widgets/settings-nav";

/**
 * `/settings`: на телефоне — список разделов, на десктопе — переход на первый доступный раздел
 * (меню слева уже на экране). Нет ни одного раздела — экран «Нет прав».
 */
export function SettingsIndexPage() {
  const { t } = useTranslation();
  const isCompact = useIsCompact();
  const sections = useSettingsSections();
  const first = sections[0];
  if (!first) return <Redirect to={ROUTES.noAccess} />;
  if (!isCompact) return <Redirect to={first.route} />;
  return (
    <section className="flex flex-col gap-4">
      <PageTitle size="sub">{t("sections.settings")}</PageTitle>
      <SettingsSectionList />
    </section>
  );
}
