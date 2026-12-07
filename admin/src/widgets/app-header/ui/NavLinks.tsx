import { cn } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { NavLink } from "react-router";
import { ROUTES } from "@/shared/config/routes";
import { useSession } from "@/entities/session";
import { visibleNavItems } from "../model/nav-items";

interface NavLinksProps {
  /** `bar` — полоса в шапке (десктоп); `list` — столбик в шторке меню. */
  layout: "bar" | "list";
  onNavigate?: () => void;
}

/** Разделы по правам пользователя: активный подчёркнут и жирный, метка «этап 3» у будущих разделов. */
export function NavLinks({ layout, onNavigate }: NavLinksProps) {
  const { t } = useTranslation();
  const items = visibleNavItems(useSession());
  const bar = layout === "bar";

  return (
    <nav
      aria-label={t("header.nav")}
      className={cn(bar ? "flex gap-6 self-stretch" : "flex flex-col")}
    >
      {items.map((item) => (
        <NavLink
          key={item.route}
          to={item.route}
          // «Дашборд» (`/`) — только точное совпадение; остальные разделы подсвечены и на вложенных
          // страницах (профиль оператора `/operators/:id`).
          end={item.route === ROUTES.dashboard}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              "flex items-center gap-2 whitespace-nowrap focus-visible:focus-ring",
              bar
                ? "border-b-2 border-transparent px-1 text-body"
                : "min-h-control-lg rounded-field px-2 text-item hover:bg-surface-2",
              isActive
                ? bar
                  ? "border-ink font-bold text-ink"
                  : "bg-surface-2 font-bold text-ink"
                : "text-text-secondary",
            )
          }
        >
          {t(item.labelKey)}
          {item.stage ? (
            <span className="rounded-tag bg-surface-2 px-1.5 text-caption text-text-secondary">
              {t("status.stage3")}
            </span>
          ) : null}
        </NavLink>
      ))}
    </nav>
  );
}
