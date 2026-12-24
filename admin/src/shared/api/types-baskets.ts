import type { components, operations } from "@pm/api-client";

type Schemas = components["schemas"];

// ── Корзины, расписание, конкуренты, маркеты ──
export type Basket = Schemas["Basket"];
export type BasketPage = Schemas["BasketPage"];
export type BasketSchedule = Schemas["BasketSchedule"];
export type BasketVersionSummary = Schemas["BasketVersionSummary"];
export type CreateBasketRequest = Schemas["CreateBasketRequest"];
export type UpdateBasketRequest = Schemas["UpdateBasketRequest"];
export type PutBasketScheduleRequest = Schemas["PutBasketScheduleRequest"];
export type BasketCompetitor = Schemas["BasketCompetitor"];
export type BasketStore = Schemas["BasketStore"];
export type BasketStorePage = Schemas["BasketStorePage"];
export type BasketStoreSelection = Schemas["BasketStoreSelection"];
export type BasketStoresChange = Schemas["BasketStoresChange"];
export type BasketOperator = Schemas["BasketOperator"];
export type BasketOperatorsChange = Schemas["BasketOperatorsChange"];
export type PutBasketOperatorsRequest = Schemas["PutBasketOperatorsRequest"];
export type BasketOwnerCandidate = Schemas["BasketOwnerCandidate"];
export type BasketsQuery = NonNullable<operations["basketsList"]["parameters"]["query"]>;
export type BasketStoresQuery = NonNullable<operations["basketLinksStores"]["parameters"]["query"]>;
export type Frequency = BasketSchedule["frequency"];

/** Повтор волн в порядке показа. */
export const FREQUENCIES = [
  "once",
  "week",
  "two_weeks",
  "month",
] as const satisfies readonly Frequency[];
/** Предел длины волны в днях для каждого повтора: дольше волны одной корзины наложились бы друг на друга. */
export const REPEAT_PERIOD_DAYS: Readonly<Record<Frequency, number>> = {
  once: 31,
  week: 7,
  two_weeks: 14,
  month: 28,
};
/** Дни старта по ISO: 1 — понедельник … 7 — воскресенье. */
export const ISO_WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;
export const COLLECTION_DAYS_MAX = 31;
export const BASKET_CODE_MAX = 32;
export const BASKET_NAME_MAX = 120;
export const BASKET_DESCRIPTION_MAX = 1000;

// ── Опорные магазины Korzinka по регионам и цены региона ──
export type BasketRegionStore = Schemas["BasketRegionStore"];
export type RegionPricesResult = Schemas["RegionPricesResult"];
export type RegionPriceSkipped = RegionPricesResult["skipped"][number];

// ── Версии корзины ──
export type BasketVersion = Schemas["BasketVersion"];
export type BasketVersionPage = Schemas["BasketVersionPage"];
export type BasketVersionDetail = Schemas["BasketVersionDetail"];
export type BasketVersionItem = Schemas["BasketVersionItem"];
export type BasketVersionComparison = Schemas["BasketVersionComparison"];
export type BasketComparisonSummary = Schemas["BasketComparisonSummary"];
export type BasketItemSnapshot = Schemas["BasketItemSnapshot"];
export type BasketItemChanges = Schemas["BasketItemChanges"];
export type NumberChange = Schemas["NumberChange"];
export type VersionStatus = BasketVersion["status"];
export type VersionItemsQuery = NonNullable<operations["basketVersionsGet"]["parameters"]["query"]>;

// ── Волны корзины ──
export type NextWavePreview = Schemas["NextWavePreview"];
export type GenerateWaveResult = Schemas["GenerateWaveResult"];
export type Wave = Schemas["Wave"];
export type WavePage = Schemas["WavePage"];
export type GenerateWaveRequest = Schemas["GenerateWaveRequest"];
export type UpdateWaveRequest = Schemas["UpdateWaveRequest"];
export type WavesQuery = NonNullable<operations["wavesList"]["parameters"]["query"]>;
export type WaveBlocker = NextWavePreview["blockers"][number];

// ── Загрузка xlsx (справочник SKU и версии корзины) ──
export type ImportIssue = Schemas["ImportIssue"];
export type ImportIssueCode = ImportIssue["code"];
export type ImportCounts = Schemas["ImportCounts"];
export type ImportColumns = Schemas["ImportColumns"];
export type ImportStatus = Schemas["BasketImportSession"]["status"];
export type ImportRowFilter = Schemas["BasketImportSession"]["rows"]["filter"];
export type ImportRowAction = Schemas["BasketImportRow"]["action"];
export type ImportRowStatus = Schemas["BasketImportRow"]["status"];
export type SkuImportSession = Schemas["SkuImportSession"];
export type SkuImportRow = Schemas["SkuImportRow"];
export type SkuImportResult = Schemas["SkuImportResult"];
export type BasketImportSession = Schemas["BasketImportSession"];
export type BasketImportRow = Schemas["BasketImportRow"];
export type BasketImportResult = Schemas["BasketImportResult"];
export type SalesPeriod = Schemas["SalesPeriod"];
export type SkuImportReportQuery = NonNullable<operations["skuImportGet"]["parameters"]["query"]>;

/** Поля формы загрузки версии корзины (multipart): даты в формате `YYYY-MM-DD`. */
export interface BasketImportUpload {
  file: File;
  valid_from: string;
  sales_period_from?: string;
  sales_period_to?: string;
}

/** Скачанный файл: содержимое и имя. */
export interface DownloadedFile {
  blob: Blob;
  fileName: string;
}

export const IMPORT_ROW_FILTERS = [
  "all",
  "errors",
  "warnings",
] as const satisfies readonly ImportRowFilter[];
