import { useMemo } from "react";
import { useReviewWaves } from "@/entities/review";

/** Неделя волн: ISO-год и номер (волна = ISO-неделя, Q-07). */
export interface WeekOption {
  isoYear: number;
  number: number;
}

/** Ключ недели для значения выбора: `2026-49`. */
export const weekValue = (week: WeekOption): string => `${week.isoYear}-${week.number}`;

/** Недели, в которых есть волны, новые первыми — для выбора недели на дашборде. */
export function useWeekOptions(): { weeks: WeekOption[]; isPending: boolean } {
  const { data, isPending } = useReviewWaves();
  const weeks = useMemo(() => {
    const seen = new Map<string, WeekOption>();
    for (const wave of data?.items ?? []) {
      const week = { isoYear: wave.iso_year, number: wave.number };
      seen.set(weekValue(week), week);
    }
    return [...seen.values()].sort((a, b) => b.isoYear - a.isoYear || b.number - a.number);
  }, [data]);
  return { weeks, isPending };
}
