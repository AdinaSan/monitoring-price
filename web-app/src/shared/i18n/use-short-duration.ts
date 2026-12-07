import { useTranslation } from "react-i18next";
import { toHoursMinutes, toShortDuration } from "../lib/duration";

/** Форматтер остатка времени: «2ч» · «2s» · «2h», минуты — «55м» · «55d» · «55m». */
export function useShortDuration(): (minutes: number) => string {
  const { t } = useTranslation();
  return (minutes) => {
    const { unit, count } = toShortDuration(minutes);
    return unit === "hours"
      ? t("units.hours_short", { count })
      : t("units.minutes_short", { count });
  };
}

/** Форматтер длительности: «1ч 52м» · «1s 52d» · «1h 52m»; меньше часа — только минуты. */
export function useHoursMinutes(): (minutes: number) => string {
  const { t } = useTranslation();
  return (value) => {
    const { hours, minutes } = toHoursMinutes(value);
    const tail = t("units.minutes_short", { count: minutes });
    return hours > 0 ? `${t("units.hours_short", { count: hours })} ${tail}` : tail;
  };
}
