import { ResponsiveSelect } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { FREQUENCIES } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { shortDate } from "@/shared/lib/format-values";
import { isoWeekday, todayInTashkent } from "@/shared/lib/iso-date";
import {
  lastAllowedEnd,
  waveLength,
  withStart,
  type WaveDates,
  type WaveDatesErrors,
} from "../model/wave-dates";
import { weekdayKey } from "../model/weekday";
import { DateField } from "./DateField";

interface WaveDatesFieldsProps {
  value: WaveDates;
  onChange: (value: WaveDates) => void;
  errors?: WaveDatesErrors;
  disabled?: boolean;
}

/** Сроки волны: начало, окончание (последний день сбора) и повтор; под полями — итог обычными словами. */
export function WaveDatesFields({ value, onChange, errors, disabled }: WaveDatesFieldsProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { start, end, repeat } = value;
  const length = waveLength(value);
  const summary =
    length !== null && length > 0
      ? [
          t("baskets.dates_summary", {
            start: shortDate(start, locale),
            end: shortDate(end, locale),
            count: length,
          }),
          t(`baskets.repeat_hint_${repeat}`, {
            weekday: t(weekdayKey(isoWeekday(start))).toLowerCase(),
            day: Number(start.slice(-2)),
          }),
        ].join(" ")
      : t("baskets.dates_hint");

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-2">
        <DateField
          label={t("baskets.f_start")}
          placeholder={t("baskets.pick_date")}
          value={start}
          onChange={(next) => onChange(withStart(value, next))}
          min={todayInTashkent()}
          error={errors?.start}
          disabled={disabled}
        />
        <DateField
          label={t("baskets.f_end")}
          placeholder={t("baskets.pick_date")}
          value={end}
          onChange={(next) => onChange({ ...value, end: next })}
          min={start === "" ? todayInTashkent() : start}
          max={start === "" ? undefined : lastAllowedEnd(start, repeat)}
          error={errors?.end}
          disabled={disabled}
        />
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-label text-text-secondary">{t("baskets.f_repeat")}</span>
        <ResponsiveSelect
          title={t("baskets.f_repeat")}
          placeholder={t("baskets.f_repeat")}
          disabled={disabled}
          value={repeat}
          onValueChange={(next) => onChange({ ...value, repeat: next })}
          options={FREQUENCIES.map((item) => ({ value: item, label: t(`baskets.freq_${item}`) }))}
        />
        <span className="text-label text-text-secondary" aria-live="polite">
          {summary}
        </span>
      </div>
    </div>
  );
}
