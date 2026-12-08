import { appIcons, Icon, useIsMobile } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link, Navigate, Outlet, useMatch } from "react-router";
import { helpPath, ROUTES } from "@/shared/config/routes";
import { DEFAULT_HELP_SLUG } from "../model/articles";
import { HelpMenu } from "./HelpMenu";

/**
 * «Обучение»: на десктопе слева список статей, справа статья; на телефоне `/help` — список,
 * в статье вверху кнопка назад. Меню и кнопки не попадают в печать (PDF собирается со статьи).
 */
export function HelpLayout() {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const atIndex = useMatch({ path: ROUTES.help, end: true }) !== null;

  if (isMobile) {
    if (atIndex) return <HelpMenu />;
    return (
      <div className="flex flex-col gap-4">
        <Link
          to={ROUTES.help}
          className="inline-flex min-h-tap items-center gap-1 self-start text-body-strong focus-visible:focus-ring print:hidden"
        >
          <Icon icon={appIcons.chevronLeft} />
          {t("help.title")}
        </Link>
        <Outlet />
      </div>
    );
  }
  if (atIndex) return <Navigate to={helpPath(DEFAULT_HELP_SLUG)} replace />;
  return (
    <div className="grid grid-cols-[15rem_minmax(0,1fr)] items-start gap-6 xl:grid-cols-[17rem_minmax(0,1fr)] xl:gap-8 print:block">
      <aside className="sticky top-6 print:hidden">
        <HelpMenu />
      </aside>
      <div className="min-w-0">
        <Outlet />
      </div>
    </div>
  );
}
