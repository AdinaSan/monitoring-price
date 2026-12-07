import { appIcons, Icon, useIsMobile } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link, Outlet, useMatch } from "react-router";
import { ROUTES } from "@/shared/config/routes";
import { SettingsMenu } from "@/widgets/settings-nav";

/**
 * Каркас `/settings/*` (Settings): на десктопе слева меню разделов, справа страница раздела;
 * на телефоне `/settings` — список разделов, а внутри раздела вверху кнопка «Настройки» назад к списку.
 */
export function SettingsLayout() {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const atIndex = useMatch({ path: ROUTES.settings, end: true }) !== null;

  if (isMobile) {
    return (
      <div className="flex flex-col gap-4">
        {atIndex ? null : (
          <Link
            to={ROUTES.settings}
            className="inline-flex min-h-tap items-center gap-1 self-start text-body-strong focus-visible:focus-ring"
          >
            <Icon icon={appIcons.chevronLeft} />
            {t("sections.settings")}
          </Link>
        )}
        <Outlet />
      </div>
    );
  }
  return (
    <div className="grid grid-cols-[15rem_minmax(0,1fr)] items-start gap-6 xl:grid-cols-[16rem_minmax(0,1fr)] xl:gap-8">
      <aside className="sticky top-6">
        <SettingsMenu />
      </aside>
      <div className="min-w-0">
        <Outlet />
      </div>
    </div>
  );
}
