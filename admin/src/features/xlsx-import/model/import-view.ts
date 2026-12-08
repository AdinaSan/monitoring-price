import type {
  BasketImportResult,
  BasketImportRow,
  BasketImportSession,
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
  SalesPeriod,
  SkuImportResult,
  SkuImportRow,
  SkuImportSession,
} from "@/shared/api";

/** Что загружаем: справочник SKU, новую версию конкретной корзины или прошлую волну из Excel. */
export type ImportKind =
  { type: "sku" } | { type: "basket"; basketId: string } | { type: "history" };

export interface ImportRowView {
  rowNumber: number;
  key: string | null;
  title: string;
  action: ImportRowAction;
  status: ImportRowStatus;
  issues: ImportIssue[];
  basket: BasketImportRow["values"] | null;
  sku: SkuImportRow["values"] | null;
  history: HistoryImportValues | null;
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

/** Единый вид сессии загрузки для обоих видов: экран не знает, чей это файл. */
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
}

export function fromSkuSession(session: SkuImportSession): ImportView {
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
    rows: session.rows.items.map((row) => ({
      rowNumber: row.row_number,
      key: row.key,
      title: row.values.name ?? row.values.code ?? "",
      action: row.action,
      status: row.status,
      issues: row.issues,
      basket: null,
      sku: row.values,
      history: null,
    })),
    basket: null,
    skuResult: session.result,
    history: null,
  };
}

export function fromBasketSession(session: BasketImportSession): ImportView {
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
    rows: session.rows.items.map((row) => ({
      rowNumber: row.row_number,
      key: row.key,
      title: row.values.name ?? row.values.catalog_name ?? row.values.sku_code ?? "",
      action: row.action,
      status: row.status,
      issues: row.issues,
      basket: row.values,
      sku: null,
      history: null,
    })),
    basket: {
      validFrom: session.valid_from,
      salesPeriod: session.sales_period,
      baseVersion: session.base_version,
      comparison: session.comparison,
      result: session.result,
    },
    skuResult: null,
    history: null,
  };
}

export function fromHistorySession(session: HistoryImportSession): ImportView {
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
    rows: session.rows.items.map((row) => ({
      rowNumber: row.row_number,
      key: row.key,
      title: row.key ?? "",
      action: row.action,
      status: row.status,
      issues: row.issues,
      basket: null,
      sku: null,
      history: row.values,
    })),
    basket: null,
    skuResult: null,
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
