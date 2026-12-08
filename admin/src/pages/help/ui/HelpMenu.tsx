import { cn, Icon, StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { NavLink } from "react-router";
import { useSession } from "@/entities/session";
import { helpPath } from "@/shared/config/routes";
import { HELP_ARTICLES } from "../model/articles";

/** Список статей «Обучения»: слева на десктопе, отдельным экраном на телефоне; статья роли помечена. */
export function HelpMenu() {
  const { t } = useTranslation();
  const me = useSession();
  return (
    <nav aria-label={t("help.title")} className="flex flex-col gap-1">
      <h2 className="px-3 pb-2 text-body-strong text-text-secondary">{t("help.title")}</h2>
      {HELP_ARTICLES.map((article) => (
        <NavLink
          key={article.slug}
          to={helpPath(article.slug)}
          className={({ isActive }) =>
            cn(
              "flex min-h-tap items-center gap-3 rounded-field px-3 py-2 text-item focus-visible:focus-ring",
              isActive
                ? "bg-surface-1 font-bold text-ink"
                : "text-text-secondary hover:bg-surface-2",
            )
          }
        >
          <Icon icon={article.icon} />
          <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
            <span>{t(`help.articles.${article.slug}`)}</span>
            {article.role === me.role ? (
              <StatusTag status="checked">{t("help.for_your_role")}</StatusTag>
            ) : null}
          </span>
        </NavLink>
      ))}
    </nav>
  );
}
