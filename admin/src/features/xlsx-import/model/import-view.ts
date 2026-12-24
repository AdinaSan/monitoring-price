import type {
  BasketImportResult,
  BasketImportRow,
  BasketImportSession,
  CompetitorImportRow,
  CompetitorImportSession,
  HistoryCompetitor,
  HistoryImportResult,
  HistoryImportSession,
  HistoryImportValues,
  HistoryUnknownCompetitor,
  ImportColumns,
  ImportCounts,
  ImportIssue,
  ImportRowAction,
  ImportRowFilter,
  ImportRowStatus,
  ImportStatus,
  PaginationMeta,
  PricingSheetReport,
  SalesPeriod,
  SkuImportResult,
  SkuImportRow,
  SkuImportSession,
  SkuPricingImportResult,
  SkuPricingImportRow,
  SkuPricingImportSession,
  SkuSetChange,
} from "@/shared/api";

/** Что загружаем: справочник SKU, версию корзины, прошлую волну, конкурентов или «Цены и продажи». */
export type ImportKind =
  | { type: "sku" }
  | { type: "basket"; basketId: string }
  | { type: "history" }
  | { type: "competitor" }
  | { type: "pricing" };

export interface ImportRowView {
  /** Ключ строки в списке: на двух листах номера строк повторяются. */
  id: string;
  rowNumber: number;
  key: string | null;
  title: string;
  action: ImportRowAction;
  status: ImportRowStatus;
  issues: ImportIssue[];
  basket: BasketImportRow["values"] | null;
  sku: SkuImportRow["values"] | null;
  history: HistoryImportValues | null;
  competitor: CompetitorImportRow["values"] | null;
  pricing: SkuPricingImportRow["values"] | null;
}

/** «Цены и продажи»: сводка по листам, период продаж, неизвестные коды и итог применения. */
export interface PricingImportInfo {
  sheets: PricingSheetReport[];
  salesPeriod: SalesPeriod | null;
  keepsPurchase: boolean;
  unknownStores: string[];
  unknownSkus: string[];
  result: SkuPricingImportResult | null;
}

/** Прошлая волна: корзина, регион, неделя, найденные и ненайденные блоки конкурентов, итог применения. */
export interface HistoryImportInfo {
  basketId: string;
  regionId: string;
  waveDate: string;
  number: number;
  competitors: HistoryCompetitor[];
  unknownCompetitors: HistoryUnknownCompetitor[];
  result: HistoryImportResult | null;
}

export interface BasketImportInfo {
  validFrom: string;
  salesPeriod: SalesPeriod;
  baseVersion: BasketImportSession["base_version"];
  comparison: BasketImportSession["comparison"];
  result: BasketImportResult | null;
}

/** Конкуренты: что создаст применение и итог после него. */
export type CompetitorImportInfo = Pick<CompetitorImportSession, "plan" | "result">;

/** Единый вид сессии загрузки для всех видов: экран не знает, чей это файл. */
export interface ImportView {
  id: string;
  status: ImportStatus;
  canApply: boolean;
  fileName: string;
  fileSize: number;
  sheetName: string;
  counts: ImportCounts;
  columns: ImportColumns;
  fileIssues: ImportIssue[];
  expiresAt: string;
  filter: ImportRowFilter;
  meta: PaginationMeta;
  rows: ImportRowView[];
  basket: BasketImportInfo | null;
  skuResult: SkuImportResult | null;
  history: HistoryImportInfo | null;
  competitors: CompetitorImportInfo | null;
  pricing: PricingImportInfo | null;
  /** Изменения наборов SKU; `null` — не справочник или колонки «Набор» нет. */
  setChanges: SkuSetChange[] | null;
}

const NO_ROW_VALUES = {
  basket: null,
  sku: null,
  history: null,
  competitor: null,
  pricing: null,
} as const;

type AnySession =
  | SkuImportSession
  | BasketImportSession
  | HistoryImportSession
  | CompetitorImportSession
  | SkuPricingImportSession;

/** Общая часть отчёта; блоки своего вида загрузки (`basket`, `history`, …) добавляет каждый `from*`. */
function sessionView(session: AnySession) {
  return {
    id: session.id,
    status: session.status,
    canApply: session.can_apply,
    fileName: session.file_name,
    fileSize: session.file_size,
    sheetName: session.sheet_name,
    counts: session.counts,
    columns: session.columns,
    fileIssues: session.file_issues,
    expiresAt: session.expires_at,
    filter: session.rows.filter,
    meta: session.rows.meta,
    basket: null,
    skuResult: null,
    history: null,
    competitors: null,
    pricing: null,
    setChanges: null,
  };
}

export function fromSkuSession(session: SkuImportSession): ImportView {
  return {
    ...sessionView(session),
    rows: session.rows.items.map((row) => ({
      ...NO_ROW_VALUES,
      id: String(row.row_number),
      rowNumber: row.row_number,
      key: row.key,
      title: row.values.name ?? row.values.code ?? "",
      action: row.action,
      status: row.status,
      issues: row.issues,
      sku: row.values,
    })),
    skuResult: session.result,
    setChanges: session.set_changes,
  };
}

export function fromBasketSession(session: BasketImportSession): ImportView {
  return {
    ...sessionView(session),
    rows: session.rows.items.map((row) => ({
      ...NO_ROW_VALUES,
      id: String(row.row_number),
      rowNumber: row.row_number,
      key: row.key,
      title: row.values.name ?? row.values.catalog_name ?? row.values.sku_code ?? "",
      action: row.action,
      status: row.status,
      issues: row.issues,
      basket: row.values,
    })),
    basket: {
      validFrom: session.valid_from,
      salesPeriod: session.sales_period,
      baseVersion: session.base_version,
      comparison: session.comparison,
      result: session.result,
    },
  };
}

export function fromHistorySession(session: HistoryImportSession): ImportView {
  return {
    ...sessionView(session),
    rows: session.rows.items.map((row) => ({
      ...NO_ROW_VALUES,
      id: String(row.row_number),
      rowNumber: row.row_number,
      key: row.key,
      title: row.key ?? "",
      action: row.action,
      status: row.status,
      issues: row.issues,
      history: row.values,
    })),
    history: {
      basketId: session.basket_id,
      regionId: session.region_id,
      waveDate: session.wave_date,
      number: session.number,
      competitors: session.competitors,
      unknownCompetitors: session.unknown_competitors,
      result: session.result,
    },
  };
}

export function fromCompetitorSession(session: CompetitorImportSession): ImportView {
  return {
    ...sessionView(session),
    rows: session.rows.items.map((row) => ({
      ...NO_ROW_VALUES,
      id: String(row.row_number),
      rowNumber: row.row_number,
      key: null,
      title: [row.values.competitor, row.values.store].filter(Boolean).join(" · "),
      action: row.action,
      status: row.status,
      issues: row.issues,
      competitor: row.values,
    })),
    competitors: { plan: session.plan, result: session.result },
  };
}

export function fromPricingSession(session: SkuPricingImportSession): ImportView {
  return {
    ...sessionView(session),
    rows: session.rows.items.map((row) => ({
      ...NO_ROW_VALUES,
      id: `${row.values.sheet}-${row.row_number}`,
      rowNumber: row.row_number,
      key: row.key,
      title: row.values.sku_name ?? row.values.sku_code ?? "",
      action: row.action,
      status: row.status,
      issues: row.issues,
      pricing: row.values,
    })),
    pricing: {
      sheets: session.sheets,
      salesPeriod: session.sales_period,
      keepsPurchase: session.keeps_purchase,
      unknownStores: session.unknown_store_codes,
      unknownSkus: session.unknown_sku_codes,
      result: session.result,
    },
  };
}
