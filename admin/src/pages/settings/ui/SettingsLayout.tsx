import { useIsCompact } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Outlet, useMatch } from "react-router";
import { ROUTES } from "@/shared/config/routes";
import { BackLink } from "@/shared/ui";
import { SettingsMenu } from "@/widgets/settings-nav";

/** Страница раздела настроек (`/settings/roles`); глубже (корзина, загрузка xlsx) — своя кнопка «назад». */
const SETTINGS_SECTION = `${ROUTES.settings}/:section`;

/**
 * Каркас `/settings/*` (Settings): от 1024px слева меню разделов, справа страница раздела;
 * на телефоне и планшете `/settings` — список разделов, а в разделе вверху кнопка «Настройки» назад к списку.
 * На вложенных экранах (корзина, загрузка xlsx) у страницы своя кнопка «назад», вторую не показываем.
 * Колонка страницы — контейнер для container queries: заголовок подбирает кегль по её ширине.
 */
export function SettingsLayout() {
  const { t } = useTranslation();
  const isCompact = useIsCompact();
  const atSection = useMatch({ path: SETTINGS_SECTION, end: true }) !== null;

  if (isCompact) {
    return (
      <div className="flex flex-col gap-4">
        {atSection ? <BackLink to={ROUTES.settings}>{t("sections.settings")}</BackLink> : null}
        <Outlet />
      </div>
    );
  }
  return (
    <div className="grid grid-cols-[15rem_minmax(0,1fr)] items-start gap-6 xl:grid-cols-[16rem_minmax(0,1fr)] xl:gap-8">
      <aside className="sticky top-6">
        <SettingsMenu />
      </aside>
      <div className="@container min-w-0">
        <Outlet />
      </div>
    </div>
  );
}
