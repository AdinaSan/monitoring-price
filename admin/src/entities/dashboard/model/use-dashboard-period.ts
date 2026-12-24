import { useMemo } from "react";
import { useSearchParams } from "react-router";
import { readPeriod, writePeriod, type DashboardPeriod } from "./dashboard-period";

/**
 * Период «Графиков и виджетов» — один на графики недели и «Мои виджеты». Хранится в адресе
 * (`?week=2026-49&trend=12`): перезагрузка и ссылка коллеге сохраняют выбор.
 */
export function useDashboardPeriod() {
  const [search, setSearch] = useSearchParams();
  const period = useMemo(() => readPeriod(search), [search]);
  const change = (patch: Partial<DashboardPeriod>) =>
    setSearch((previous) => writePeriod(previous, patch), { replace: true });
  return { period, change };
}
