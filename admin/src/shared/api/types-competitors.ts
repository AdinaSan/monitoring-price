import type { components, operations } from "@pm/api-client";

type Schemas = components["schemas"];

// ── Экран «Конкуренты»: сети и базары с маркетами внутри, загрузка xlsx ──
export type Competitor = Schemas["Competitor"];
export type CompetitorPage = Schemas["CompetitorPage"];
export type CompetitorPrimaryRegion = Schemas["CompetitorPrimaryRegion"];
export type CompetitorStoreInput = Schemas["CompetitorStoreInput"];
export type CreateCompetitorRequest = Schemas["CreateCompetitorRequest"];
export type CompetitorsQuery = NonNullable<operations["competitorsList"]["parameters"]["query"]>;
export type CompetitorImportSession = Schemas["CompetitorImportSession"];
export type CompetitorImportRow = Schemas["CompetitorImportRow"];
export type CompetitorImportPlan = Schemas["CompetitorImportPlan"];
export type CompetitorImportResult = Schemas["CompetitorImportResult"];

/** Маркетов в одной форме добавления (`stores` в `POST /admin/competitors`); больше — загрузкой xlsx. */
export const COMPETITOR_STORES_MAX = 50;
