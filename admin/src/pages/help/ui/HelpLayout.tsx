import { useIsCompact } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Navigate, Outlet, useMatch } from "react-router";
import { helpPath, ROUTES } from "@/shared/config/routes";
import { useLocale } from "@/shared/i18n";
import { BackLink } from "@/shared/ui";
import { usePrefetchArticles } from "../model/article-content";
import { DEFAULT_HELP_SLUG } from "../model/articles";
import { HelpMenu } from "./HelpMenu";

/**
 * «Обучение»: от 1024px слева список статей, справа статья; на телефоне и планшете `/help` — список,
 * в статье вверху кнопка назад. Меню и кнопки не попадают в печать (PDF собирается со статьи).
 */
export function HelpLayout() {
  const { t } = useTranslation();
  usePrefetchArticles(useLocale().locale);
  const isCompact = useIsCompact();
  const atIndex = useMatch({ path: ROUTES.help, end: true }) !== null;

  if (isCompact) {
    if (atIndex) return <HelpMenu />;
    return (
      <div className="flex flex-col gap-4">
        <BackLink to={ROUTES.help}>{t("help.title")}</BackLink>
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
