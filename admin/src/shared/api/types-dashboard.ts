import type { components, operations } from "@pm/api-client";

type Schemas = components["schemas"];

/** «Дашборд» (`Admin · Dashboard`, право `dashboard.view`): типы — из сгенерированной схемы. */
export type DashboardSummary = Schemas["DashboardSummary"];
export type DashboardMatrix = Schemas["DashboardMatrix"];
export type DashboardMatrixRow = Schemas["DashboardMatrixRow"];
export type DashboardAttention = Schemas["DashboardAttention"];
export type DashboardAttentionRow = Schemas["DashboardAttentionRow"];
export type DashboardAttentionMarket = Schemas["DashboardAttentionMarket"];
/** «Что нужно сделать сегодня»: счётчики плиток и идущие сборы (`GET /admin/dashboard/now`). */
export type DashboardNow = Schemas["DashboardNow"];
export type DashboardNowTarget = Schemas["DashboardNowTarget"];
export type DashboardNowCollection = Schemas["DashboardNowCollection"];
export type DashboardLive = Schemas["DashboardLive"];
export type DashboardLiveLock = Schemas["DashboardLiveLock"];
export type DashboardCollectionDay = Schemas["DashboardCollectionDay"];
export type DashboardRegionProgress = Schemas["DashboardRegionProgress"];
export type WaveWeek = Schemas["WaveWeek"];
export type WaveStatusCounts = Schemas["WaveStatusCounts"];
export type DashboardRowProgress = Schemas["DashboardRowProgress"];

/** Выбор недели волн и региона (`GET /admin/dashboard`, `/matrix`). */
export type DashboardQuery = NonNullable<operations["dashboardSummary"]["parameters"]["query"]>;
/** То же + число строк «Требуют внимания». */
export type DashboardAttentionQuery = NonNullable<
  operations["dashboardAttention"]["parameters"]["query"]
>;
export type DashboardNowQuery = NonNullable<operations["dashboardNow"]["parameters"]["query"]>;
export type DashboardLiveQuery = NonNullable<operations["dashboardLive"]["parameters"]["query"]>;

export type AttentionMarketKind = DashboardAttentionMarket["kinds"][number];
export type DashboardMarketStatus = DashboardAttentionMarket["status"];

export const ATTENTION_MARKET_KINDS = [
  "overdue",
  "not_collected",
  "rework",
  "stuck",
] as const satisfies readonly AttentionMarketKind[];
