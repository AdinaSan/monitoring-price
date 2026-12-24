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

  // Страница раздела стоит на одном месте дерева при любой ширине: поворот планшета
  // или изменение окна не сбрасывает введённое (мастер корзины, формы).
  return (
    <div
      className={
        isCompact
          ? "flex flex-col gap-4"
          : "grid grid-cols-[15rem_minmax(0,1fr)] items-start gap-6 xl:grid-cols-[16rem_minmax(0,1fr)] xl:gap-8"
      }
    >
      {isCompact ? (
        atSection ? (
          <BackLink to={ROUTES.settings}>{t("sections.settings")}</BackLink>
        ) : (
          <span hidden />
        )
      ) : (
        <aside className="sticky top-6">
          <SettingsMenu />
        </aside>
      )}
      <div className="@container min-w-0">
        <Outlet />
      </div>
    </div>
  );
}
