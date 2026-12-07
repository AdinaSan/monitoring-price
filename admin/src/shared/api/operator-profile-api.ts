import type {
  OperatorCalendar,
  OperatorMarkets,
  OperatorMarketsQuery,
  OperatorStats,
  OperatorStatsQuery,
} from "./types-operator-profile";

/** Профиль оператора: маркеты, статистика, календарь (`operators.view`; карточка и доступ — в `AdminApi`). */
export interface OperatorProfileApi {
  /** `GET /admin/operators/{id}/markets`: «Маркеты за волну» и текущий маркет. */
  getOperatorMarkets: (id: string, query: OperatorMarketsQuery) => Promise<OperatorMarkets>;
  /** `GET /admin/operators/{id}/stats`: визиты, проверено SKU, доля предупреждений, столбцы, «Где собирал». */
  getOperatorStats: (id: string, query: OperatorStatsQuery) => Promise<OperatorStats>;
  /** `GET /admin/operators/{id}/calendar?month=YYYY-MM`: дни визитов месяца. */
  getOperatorCalendar: (id: string, month: string) => Promise<OperatorCalendar>;
}
