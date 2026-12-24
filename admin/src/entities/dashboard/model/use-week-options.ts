import { useMemo } from "react";
import { useReviewWaves } from "@/entities/review";
import { weekValue, type WeekOption } from "./week";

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
