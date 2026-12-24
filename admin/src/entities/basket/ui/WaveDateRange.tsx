import { useTranslation } from "react-i18next";
import { todayInTashkent } from "@/shared/lib/iso-date";
import {
  lastAllowedEnd,
  withStart,
  type WaveDates,
  type WaveDatesErrors,
} from "../model/wave-dates";
import { DateField } from "./DateField";

interface WaveDateRangeProps {
  value: WaveDates;
  onChange: (value: WaveDates) => void;
  errors?: WaveDatesErrors;
  disabled?: boolean;
}

/** Начало и окончание сбора: окончание не раньше начала и не длиннее периода повтора. */
export function WaveDateRange({ value, onChange, errors, disabled }: WaveDateRangeProps) {
  const { t } = useTranslation();
  const { start, end, repeat } = value;
  return (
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
  );
}
