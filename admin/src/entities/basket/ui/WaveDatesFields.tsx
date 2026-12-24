import { ResponsiveSelect } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { FREQUENCIES, type Frequency } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { shortDate } from "@/shared/lib/format-values";
import { isoWeekday } from "@/shared/lib/iso-date";
import { waveLength, type WaveDates, type WaveDatesErrors } from "../model/wave-dates";
import { weekdayKey } from "../model/weekday";
import { WaveDateRange } from "./WaveDateRange";

interface WaveDatesFieldsProps {
  value: WaveDates;
  onChange: (value: WaveDates) => void;
  errors?: WaveDatesErrors;
  disabled?: boolean;
  /** Доступные повторы; один — выбирать нечего, поле скрыто (разовая корзина). */
  repeats?: readonly Frequency[];
}

/** Сроки волны: начало, окончание (последний день сбора) и повтор; под полями — итог обычными словами. */
export function WaveDatesFields({
  value,
  onChange,
  errors,
  disabled,
  repeats = FREQUENCIES,
}: WaveDatesFieldsProps) {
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
      <WaveDateRange value={value} onChange={onChange} errors={errors} disabled={disabled} />
      <div className="flex flex-col gap-2">
        {repeats.length > 1 ? (
          <>
            <span className="text-label text-text-secondary">{t("baskets.f_repeat")}</span>
            <ResponsiveSelect
              title={t("baskets.f_repeat")}
              placeholder={t("baskets.f_repeat")}
              disabled={disabled}
              value={repeat}
              onValueChange={(next) => onChange({ ...value, repeat: next })}
              options={repeats.map((item) => ({ value: item, label: t(`baskets.freq_${item}`) }))}
            />
          </>
        ) : null}
        <span className="text-label text-text-secondary" aria-live="polite">
          {summary}
        </span>
      </div>
    </div>
  );
}
