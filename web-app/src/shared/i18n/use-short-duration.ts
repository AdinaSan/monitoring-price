import { useTranslation } from "react-i18next";
import { toShortDuration } from "../lib/duration";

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
