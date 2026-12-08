import type { ImportReportRequest } from "./imports-api";
import type { DownloadedFile } from "./types-baskets";
import type {
  BasketIndexes,
  BasketIndexesQuery,
  CategoryReport,
  CategoryReportQuery,
  ContributionsQuery,
  HistoryImportSession,
  HistoryImportUpload,
  HistoryWaveList,
  HistoryWavesQuery,
  IndexContributions,
  IndexReport,
  IndexReportQuery,
  IndexTrend,
  IndexTrendQuery,
  MarketMedian,
  MarketMedianQuery,
  PiRecalculateResult,
} from "./types-indexes";

/**
 * «Индексы» (`Admin · Indexes`): PI по конкурентам, корзинам, категориям и КМ, тренд, вклад SKU, медиана рынка.
 * Чтение — право `indexes.view`, данные только своих регионов (чужой `region_id` — 403). PI приходит с полной
 * точностью; на экране — 2 знака и смысл словами. `official=false` — черновик по всем внесённым ценам.
 */
export interface IndexesApi {
  /** `GET /admin/indexes/baskets`: PI по конкурентам и корзинам недели; без недели — последняя с волнами. */
  getBasketIndexes: (query: BasketIndexesQuery) => Promise<BasketIndexes>;
  /** `GET /admin/indexes`: PI волны в разрезе (сеть, сеть × регион, × категория, × КМ). */
  getIndexReport: (query: IndexReportQuery) => Promise<IndexReport>;
  /** `GET /admin/indexes/report`: «категория × конкурент» или «КМ × конкурент» с дешевле / дороже / равно. */
  getCategoryReport: (query: CategoryReportQuery) => Promise<CategoryReport>;
  /** `GET /admin/indexes/trend`: PI корзины по последним волнам; 404 — нет корзины. */
  getIndexTrend: (query: IndexTrendQuery) => Promise<IndexTrend>;
  /** `GET /admin/indexes/contributions`: SKU с наибольшим по модулю вкладом в PI − 1. */
  getIndexContributions: (query: ContributionsQuery) => Promise<IndexContributions>;
  /** `GET /admin/indexes/market-median`: медиана, мин. и макс. цена конкурентов по SKU и PI к медиане. */
  getMarketMedian: (query: MarketMedianQuery) => Promise<MarketMedian>;
  /** `POST /admin/pi/recalculate` (право `review.approve`): пересчитать официальный снимок PI волны. */
  recalculatePi: (waveId: string) => Promise<PiRecalculateResult>;
  /** `GET /admin/history-waves`: загруженные прошлые волны, новые сверху. */
  listHistoryWaves: (query: HistoryWavesQuery) => Promise<HistoryWaveList>;
  /** `DELETE /admin/history-waves/{id}` (`settings.manage`): удалить прошлую волну со всеми ценами. */
  deleteHistoryWave: (id: string) => Promise<void>;
  /** `GET /admin/history-waves/import/template` (`settings.manage`): xlsx-шаблон файла прошлой волны. */
  downloadHistoryImportTemplate: () => Promise<DownloadedFile>;
  /**
   * `POST /admin/history-waves/imports` (`settings.manage`, multipart): проверить файл прошлой волны.
   * 409 `CONFLICT` — неделя занята (`details.reason`: `history_wave_exists` / `collected_wave_exists`).
   */
  uploadHistoryImport: (upload: HistoryImportUpload) => Promise<HistoryImportSession>;
  /** `GET /admin/history-waves/imports/{importId}`: страница отчёта. */
  getHistoryImport: (
    importId: string,
    request: ImportReportRequest,
  ) => Promise<HistoryImportSession>;
  /** `POST …/imports/{importId}/apply`: создаёт прошлую волну; повтор безопасен. */
  applyHistoryImport: (importId: string) => Promise<HistoryImportSession>;
  /** `DELETE …/imports/{importId}`: отменить непримененную загрузку. */
  discardHistoryImport: (importId: string) => Promise<void>;
}
