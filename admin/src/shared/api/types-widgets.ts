import type { components, operations } from "@pm/api-client";

type Schemas = components["schemas"];

/** «Каталог виджетов» и раскладка дашборда (`Admin · Widgets`, право `dashboard.view`): типы — из схемы. */
export type WidgetCatalog = Schemas["WidgetCatalog"];
export type WidgetCatalogItem = Schemas["WidgetCatalogItem"];
export type WidgetType = Schemas["WidgetType"];
export type WidgetSize = Schemas["WidgetSize"];
export type WidgetCategory = WidgetCatalogItem["category"];
export type WidgetFilterSpec = Schemas["WidgetFilterSpec"];
/** Ключ фильтра каталога: `wave` — это `wave_id` или пара `iso_year` + `number`. */
export type WidgetFilterKey = WidgetFilterSpec["key"];
/** Значения фильтров виджета в раскладке — они же query-параметры его эндпоинта. */
export type WidgetFilters = Schemas["WidgetFilters"];
export type LayoutWidget = Schemas["LayoutWidget"];
export type DashboardLayout = Schemas["DashboardLayout"];
export type SaveDashboardLayout = Schemas["SaveDashboardLayout"];
export type PriceComparison = NonNullable<WidgetFilters["compare"]>;
export type OperatorRatingSort = NonNullable<WidgetFilters["sort"]>;

/** Данные виджетов: у каждого ответа есть дискриминатор `type`. */
export type SkuPriceHistoryWidget = Schemas["SkuPriceHistoryWidget"];
export type SkuChainPricesWidget = Schemas["SkuChainPricesWidget"];
export type TopRisersWidget = Schemas["TopRisersWidget"];
export type BasketCostWidget = Schemas["BasketCostWidget"];
export type CategoryPricesWidget = Schemas["CategoryPricesWidget"];
export type PromoShareWidget = Schemas["PromoShareWidget"];
export type CompetitorPromosWidget = Schemas["CompetitorPromosWidget"];
export type RegionComparisonWidget = Schemas["RegionComparisonWidget"];
export type WaveCoverageWidget = Schemas["WaveCoverageWidget"];
export type OperatorRatingWidget = Schemas["OperatorRatingWidget"];
export type OperatorVisitsWidget = Schemas["OperatorVisitsWidget"];
export type InputQualityWidget = Schemas["InputQualityWidget"];

export type WidgetData =
  | SkuPriceHistoryWidget
  | SkuChainPricesWidget
  | TopRisersWidget
  | BasketCostWidget
  | CategoryPricesWidget
  | PromoShareWidget
  | CompetitorPromosWidget
  | RegionComparisonWidget
  | WaveCoverageWidget
  | OperatorRatingWidget
  | OperatorVisitsWidget
  | InputQualityWidget;

export type AnalyticsSku = Schemas["AnalyticsSku"];
export type AnalyticsChain = Schemas["AnalyticsChain"];
export type AnalyticsWeek = Schemas["AnalyticsWeek"];
export type WidgetCategoryRef = Schemas["WidgetCategoryRef"];
export type PromoGridRow = Schemas["PromoGridRow"];
export type PromoEpisode = Schemas["PromoEpisode"];
export type PromoSummary = Schemas["PromoSummary"];

/** «История промо конкурентов по SKU» (`GET /admin/promo-history`, BE-7.03). */
export type PromoHistory = Schemas["PromoHistory"];
export type PromoHistoryQuery = operations["promoHistoryList"]["parameters"]["query"];

export const WIDGET_SIZES = ["narrow", "half", "full"] as const satisfies readonly WidgetSize[];
export const PRICE_COMPARISONS = [
  "previous_wave",
  "month",
] as const satisfies readonly PriceComparison[];
export const OPERATOR_RATING_SORTS = [
  "rows",
  "stores",
  "speed",
  "quality",
] as const satisfies readonly OperatorRatingSort[];
export const WIDGET_CATEGORIES = [
  "prices",
  "categories",
  "geo",
  "collection",
  "operators",
] as const satisfies readonly WidgetCategory[];
