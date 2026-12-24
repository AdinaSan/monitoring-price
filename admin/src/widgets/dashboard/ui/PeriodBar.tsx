import { ResponsiveSelect, type SelectOption } from "@pm/ui";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import {
  parseWeek,
  TREND_OWN,
  TREND_WEEKS,
  useDashboard,
  useDashboardPeriod,
  useWeekLabel,
  useWeekOptions,
  WEEK_LATEST,
  weekValue,
} from "@/entities/dashboard";
import { useLocale } from "@/shared/i18n";
import { wavePeriod } from "@/shared/lib/format-values";
import { useDashboardScope } from "../model/use-dashboard-scope";

interface PeriodSelectProps {
  label: string;
  options: readonly SelectOption[];
  value: string;
  onChange: (value: string) => void;
}

function PeriodSelect({ label, options, value, onChange }: PeriodSelectProps) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1 sm:w-64">
      <label htmlFor={id} className="text-label text-text-secondary">
        {label}
      </label>
      <ResponsiveSelect
        id={id}
        className="w-full"
        title={label}
        placeholder={label}
        options={options}
        value={value}
        onValueChange={onChange}
      />
    </div>
  );
}

/**
 * Период всей секции «Графики и виджеты»: «Сбор за неделю» и «Период графиков». Один на графики недели и
 * «Мои виджеты»; на компьютере остаётся на экране при прокрутке до виджетов.
 */
export function PeriodBar() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { period, change } = useDashboardPeriod();
  const { weeks } = useWeekOptions();
  const weekLabel = useWeekLabel();
  const { data } = useDashboard(useDashboardScope());
  const { week, trendWeeks } = period;

  // Неделя из ссылки, которой нет в списке (например, другой регион), всё равно видна в выборе.
  const known = !week || weeks.some((item) => weekValue(item) === weekValue(week));
  const listed = known ? weeks : [week, ...weeks];
  const weekOptions: SelectOption[] = [
    { value: WEEK_LATEST, label: t("dashboard_screen.week_latest") },
    ...listed.map((item) => ({ value: weekValue(item), label: weekLabel(item) })),
  ];
  const trendOptions: SelectOption[] = [
    { value: TREND_OWN, label: t("dashboard_screen.trend_own") },
    ...TREND_WEEKS.map((count) => ({
      value: String(count),
      label: t("widgets.line.weeks", { count }),
    })),
  ];
  const wave = data?.wave;
  const latest = !week && wave?.starts_at && wave.ends_at ? wave : null;

  return (
    <div
      role="group"
      aria-label={t("dashboard_screen.period_title")}
      className="flex flex-col gap-3 rounded-card border border-border bg-surface-1 p-4 sm:flex-row sm:flex-wrap sm:items-end md:px-6 lg:sticky lg:top-20 lg:z-10"
    >
      <PeriodSelect
        label={t("dashboard_screen.week_title")}
        options={weekOptions}
        value={week ? weekValue(week) : WEEK_LATEST}
        onChange={(value) => change({ week: parseWeek(value) })}
      />
      <PeriodSelect
        label={t("dashboard_screen.trend_title")}
        options={trendOptions}
        value={trendWeeks === null ? TREND_OWN : String(trendWeeks)}
        onChange={(value) =>
          change({ trendWeeks: TREND_WEEKS.find((count) => String(count) === value) ?? null })
        }
      />
      {latest?.starts_at && latest.ends_at ? (
        <span className="text-body text-text-secondary tnum sm:flex sm:min-h-tap sm:items-center">
          {t("dashboard_screen.wave_label", {
            number: latest.number,
            period: wavePeriod(latest.starts_at, latest.ends_at, locale),
          })}
        </span>
      ) : null}
    </div>
  );
}
