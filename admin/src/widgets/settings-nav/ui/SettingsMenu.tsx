import { cn, Icon } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { NavLink } from "react-router";
import { useSettingsSections } from "../model/settings-sections";

/** Левое меню разделов настроек для десктопа (Settings): активный раздел выделен и помечен `aria-current`. */
export function SettingsMenu() {
  const { t } = useTranslation();
  const sections = useSettingsSections();
  return (
    <nav aria-label={t("sections.settings")} className="flex flex-col gap-1">
      <h2 className="text-body-strong px-3 pb-2 text-text-secondary">{t("sections.settings")}</h2>
      {sections.map((section) => (
        <NavLink
          key={section.route}
          to={section.route}
          className={({ isActive }) =>
            cn(
              "flex min-h-tap items-center gap-3 rounded-field px-3 text-item focus-visible:focus-ring",
              isActive
                ? "bg-surface-1 font-bold text-ink"
                : "text-text-secondary hover:bg-surface-2",
            )
          }
        >
          <Icon icon={section.icon} />
          {t(section.labelKey)}
        </NavLink>
      ))}
    </nav>
  );
}
