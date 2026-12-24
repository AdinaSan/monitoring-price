import type { components, operations } from "@pm/api-client";

type Schemas = components["schemas"];

/** «Индексы» (`Admin · Indexes`, право `indexes.view`): типы — из сгенерированной схемы. */
export type BasketIndexes = Schemas["BasketIndexes"];
export type BasketIndexAwaiting = Schemas["BasketIndexAwaiting"];
export type BasketIndexItem = Schemas["BasketIndexItem"];
export type IndexWave = Schemas["IndexWave"];
export type IndexReport = Schemas["IndexReport"];
export type IndexItem = Schemas["IndexItem"];
export type IndexSlice = IndexReport["slice"];
export type CategoryReport = Schemas["CategoryReport"];
export type CategoryReportItem = Schemas["CategoryReportItem"];
export type CategoryReportBy = CategoryReport["by"];
export type IndexTrend = Schemas["IndexTrend"];
export type TrendPoint = Schemas["TrendPoint"];
export type TrendItem = Schemas["TrendItem"];
export type IndexContributions = Schemas["IndexContributions"];
export type ContributionItem = Schemas["ContributionItem"];
export type ContributionChain = IndexContributions["chains"][number];
export type IndexSkuRef = Schemas["IndexSkuRef"];
export type MarketMedian = Schemas["MarketMedian"];
export type MarketMedianItem = Schemas["MarketMedianItem"];
export type PiToMedian = MarketMedian["pi_to_median"][number];
export type PiRecalculateResult = Schemas["PiRecalculateResult"];

/** Прошлые волны из Excel (`/admin/history-waves`). */
export type HistoryWave = Schemas["HistoryWave"];
export type HistoryWaveList = Schemas["HistoryWaveList"];
export type HistoryImportSession = Schemas["HistoryImportSession"];
export type HistoryImportRow = Schemas["HistoryImportRow"];
export type HistoryImportValues = Schemas["HistoryImportValues"];
export type HistoryImportResult = Schemas["HistoryImportResult"];
export type HistoryCompetitor = HistoryImportSession["competitors"][number];
export type HistoryUnknownCompetitor = HistoryImportSession["unknown_competitors"][number];

/** Флаг query-параметра в формате API (`"true"` / `"false"`). */
export type QueryFlag = "true" | "false";

export type BasketIndexesQuery = NonNullable<operations["indexesByBasket"]["parameters"]["query"]>;
export type IndexReportQuery = operations["indexesReport"]["parameters"]["query"];
export type CategoryReportQuery = operations["indexesCategoryReport"]["parameters"]["query"];
export type IndexTrendQuery = operations["indexAnalyticsTrend"]["parameters"]["query"];
export type ContributionsQuery = operations["indexAnalyticsContributions"]["parameters"]["query"];
export type MarketMedianQuery = operations["indexAnalyticsMarketMedian"]["parameters"]["query"];
export type HistoryWavesQuery = NonNullable<operations["historyWavesList"]["parameters"]["query"]>;

/** Форма загрузки прошлой волны: файл, корзина, регион и дата старта волны (`YYYY-MM-DD`). */
export interface HistoryImportUpload {
  file: File;
  basket_id: string;
  region_id: string;
  wave_date: string;
}

export const INDEX_SLICES = [
  "chain",
  "chain_region",
  "chain_category",
  "chain_km",
] as const satisfies readonly IndexSlice[];
export const CATEGORY_REPORT_BY = ["category", "km"] as const satisfies readonly CategoryReportBy[];
