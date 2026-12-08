import { useHistoryWaves } from "@/entities/price-index";
import { useReviewWaves } from "@/entities/review";
import type { Wave } from "@/shared/api";
import { weekValue, type WeekKey } from "./index-params";

export interface IndexWeeks {
  /** Недели с волнами — собранными или загруженными из Excel, новые первыми. */
  weeks: WeekKey[];
  /** Собранные волны недели, где ещё не всё утверждено: официальный PI по ним неполный. */
  unapprovedOf: (week: WeekKey | null) => Wave[];
}

/** Недели для выбора: волны сбора (`/admin/waves`) и прошлые волны из Excel (`/admin/history-waves`). */
export function useIndexWeeks(regionId: string | undefined): IndexWeeks {
  const collected = useReviewWaves().data?.items ?? [];
  const history = useHistoryWaves({ region_id: regionId }).data?.items ?? [];
  const seen = new Map<string, WeekKey>();
  const add = (isoYear: number, number: number) =>
    seen.set(weekValue({ isoYear, number }), { isoYear, number });
  for (const wave of collected) add(wave.iso_year, wave.number);
  for (const wave of history) add(wave.iso_year, wave.number);
  const weeks = [...seen.values()].sort((a, b) => b.isoYear - a.isoYear || b.number - a.number);
  const unapprovedOf = (week: WeekKey | null) => {
    const target = week ?? weeks[0];
    if (!target) return [];
    return collected.filter(
      (wave) =>
        wave.iso_year === target.isoYear && wave.number === target.number && wave.unapproved > 0,
    );
  };
  return { weeks, unapprovedOf };
}
