import { useMemo } from "react";
import { useDashboardPeriod } from "@/entities/dashboard";
import { useRegion } from "@/entities/region";
import type { DashboardQuery } from "@/shared/api";

/**
 * Неделя и регион графиков дашборда: регион берётся из шапки, неделя — из панели периода (по умолчанию
 * последняя). Запрос для всех блоков один, чтобы они не расходились по неделе.
 */
export function useDashboardScope(): DashboardQuery {
  const { regionId } = useRegion();
  const { week } = useDashboardPeriod().period;
  return useMemo(
    () => ({
      ...(regionId ? { region_id: regionId } : {}),
      ...(week ? { iso_year: week.isoYear, number: week.number } : {}),
    }),
    [regionId, week],
  );
}
