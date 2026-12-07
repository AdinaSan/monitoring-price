import { ResponsiveDatePicker, Segment } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useLocale } from "@/shared/i18n";
import { fromLocalDate, toLocalDate, todayInTashkent } from "@/shared/lib/iso-date";
import { STATS_PERIODS, type CustomRange, type StatsPeriod } from "../model/stats-period";

interface PeriodControlsProps {
  period: StatsPeriod;
  onPeriod: (period: StatsPeriod) => void;
  custom: CustomRange | null;
  onCustom: (range: CustomRange) => void;
}

/** Переключатель периода (Волна · Месяц · 3 месяца · Свой период); «Свой» открывает выбор дат (календарь/шторка). */
export function PeriodControls({ period, onPeriod, custom, onCustom }: PeriodControlsProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return (
    <div className="flex flex-col gap-3">
      <Segment<StatsPeriod>
        aria-label={t("operator_profile.period_label")}
        value={period}
        onValueChange={onPeriod}
        layout="grid"
        className="md:inline-flex md:self-start"
        options={STATS_PERIODS.map((value) => ({
          value,
          label: t(`operator_profile.period_${value}`),
        }))}
      />
      {period === "custom" ? (
        <ResponsiveDatePicker
          mode="range"
          locale={locale}
          title={t("operator_profile.period_custom")}
          placeholder={t("operator_profile.range_placeholder")}
          disabledDays={{ after: toLocalDate(todayInTashkent()) }}
          value={
            custom ? { from: toLocalDate(custom.from), to: toLocalDate(custom.to) } : undefined
          }
          onChange={(range) => {
            if (range?.from && range.to) {
              onCustom({ from: fromLocalDate(range.from), to: fromLocalDate(range.to) });
            }
          }}
        />
      ) : null}
    </div>
  );
}
