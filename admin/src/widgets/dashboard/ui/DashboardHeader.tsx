import { appIcons, Button, Icon, ResponsiveSelect, type SelectOption } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { weekValue, type WeekOption } from "@/entities/dashboard";
import { hasPermission, useSession } from "@/entities/session";
import type { WaveWeek } from "@/shared/api";
import { ROUTES } from "@/shared/config/routes";
import { useLocale } from "@/shared/i18n";
import { wavePeriod } from "@/shared/lib/format-values";
import { PageTitle } from "@/shared/ui";
import { WEEK_LATEST } from "../model/use-dashboard-scope";

interface DashboardHeaderProps {
  wave: WaveWeek | null;
  weeks: readonly WeekOption[];
  selected: string;
  onSelectWeek: (value: string) => void;
}

/**
 * Заголовок дашборда: «Волна N · период», выбор недели, «Экспорт в Excel» (право `export.create`)
 * и «Добавить виджет» — каталог виджетов (макет Main).
 */
export function DashboardHeader({ wave, weeks, selected, onSelectWeek }: DashboardHeaderProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const canExport = hasPermission(useSession(), "export.create");
  const options: SelectOption[] = [
    { value: WEEK_LATEST, label: t("dashboard_screen.week_latest") },
    ...weeks.map((week) => ({
      value: weekValue(week),
      label: t("dashboard_screen.week_option", { number: week.number, year: week.isoYear }),
    })),
  ];
  const period =
    wave?.starts_at && wave.ends_at ? wavePeriod(wave.starts_at, wave.ends_at, locale) : null;

  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="flex min-w-0 flex-1 basis-80 flex-col gap-3">
        <PageTitle>{t("nav.dashboard")}</PageTitle>
        <div className="flex flex-wrap items-center gap-3">
          {wave && period ? (
            <span className="text-body text-text-secondary tnum">
              {t("dashboard_screen.wave_label", { number: wave.number, period })}
            </span>
          ) : null}
          {weeks.length > 1 ? (
            <ResponsiveSelect
              className="w-full sm:w-64"
              title={t("dashboard_screen.week_title")}
              placeholder={t("dashboard_screen.week_latest")}
              options={options}
              value={selected}
              onValueChange={onSelectWeek}
            />
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {canExport ? (
          <Button asChild variant="secondary">
            <Link to={ROUTES.export}>
              <Icon icon={appIcons.export} />
              {t("common.export_xlsx")}
            </Link>
          </Button>
        ) : null}
        <Button asChild>
          <Link to={ROUTES.widgets}>
            <Icon icon={appIcons.add} />
            {t("common.add_widget")}
          </Link>
        </Button>
      </div>
    </div>
  );
}
