import { useMemo, useState } from "react";
import { useWeekOptions, weekValue, type WeekOption } from "@/entities/dashboard";
import { useRegion } from "@/entities/region";
import type { DashboardQuery } from "@/shared/api";

/** Значение выбора «последняя неделя»: сервер сам берёт последнюю неделю с волнами в регионах. */
export const WEEK_LATEST = "latest";

/** Сколько строк и маркетов «Требуют внимания» запрашиваем (остальное — в «Проверке»). */
export const ATTENTION_LIMIT = 6;

/**
 * Неделя и регион дашборда: регион берётся из шапки, неделя — из выбора (по умолчанию последняя).
 * Запрос для всех блоков один, чтобы они не расходились по неделе.
 */
export function useDashboardScope() {
  const { regionId } = useRegion();
  const { weeks } = useWeekOptions();
  const [week, setWeek] = useState<WeekOption | null>(null);

  const query = useMemo<DashboardQuery>(
    () => ({
      ...(regionId ? { region_id: regionId } : {}),
      ...(week ? { iso_year: week.isoYear, number: week.number } : {}),
    }),
    [regionId, week],
  );

  const select = (value: string) =>
    setWeek(weeks.find((item) => weekValue(item) === value) ?? null);

  return { query, weeks, selected: week ? weekValue(week) : WEEK_LATEST, select, regionId };
}
