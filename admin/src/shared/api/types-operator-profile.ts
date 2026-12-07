import type { components, operations } from "@pm/api-client";

type Schemas = components["schemas"];

/** «Профиль оператора» (`Admin · Operators`, право `operators.view`): типы — из сгенерированной схемы. */
export type OperatorMarkets = Schemas["OperatorMarkets"];
export type OperatorMarket = Schemas["OperatorMarket"];
export type OperatorStats = Schemas["OperatorStats"];
export type OperatorStatsBucket = Schemas["OperatorStatsBucket"];
export type OperatorStatsTotals = Schemas["OperatorStatsTotals"];
export type OperatorCalendar = Schemas["OperatorCalendar"];
export type OperatorCalendarDay = Schemas["OperatorCalendarDay"];
export type OperatorActivity = Schemas["OperatorActivity"];
export type OperatorCurrentMarket = Schemas["OperatorCurrentMarket"];

/** Неделя волны для «Маркетов за волну» (`GET /admin/operators/{id}/markets`). */
export type OperatorMarketsQuery = NonNullable<
  operations["operatorProfileMarkets"]["parameters"]["query"]
>;
/** Период и шаг столбцов статистики (`GET /admin/operators/{id}/stats`). */
export type OperatorStatsQuery = operations["operatorProfileStatistics"]["parameters"]["query"];
export type StatsGroupBy = NonNullable<OperatorStatsQuery["group_by"]>;
