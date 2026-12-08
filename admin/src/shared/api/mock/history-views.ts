import type {
  HistoryImportRow,
  HistoryImportSession,
  ImportCounts,
  ImportRowFilter,
} from "../types";
import { paginate } from "./common";
import { HISTORY_COLUMNS } from "./history-import-sim";
import type { MockHistoryImport, MockHistoryRow } from "./indexes-state";

const SHEET_NAME = "KVI";
const HEADER_ROW = 2;

function actionOf(row: MockHistoryRow): HistoryImportRow["action"] {
  if (row.status === "error") return "invalid";
  return row.skuId === null ? "unchanged" : "create";
}

export function historyCounts(record: MockHistoryImport): ImportCounts {
  const { rows } = record;
  const sum = (severity: "error" | "warning") =>
    rows.reduce(
      (total, row) => total + row.issues.filter((i) => i.severity === severity).length,
      0,
    );
  const fileWarnings = record.fileIssues.filter((item) => item.severity === "warning").length;
  const byAction = (action: HistoryImportRow["action"]) =>
    rows.filter((row) => actionOf(row) === action).length;
  return {
    rows_total: rows.length,
    rows_with_errors: rows.filter((row) => row.status === "error").length,
    rows_with_warnings: rows.filter((row) => row.status === "warning").length,
    errors_total: sum("error"),
    warnings_total: sum("warning") + fileWarnings,
    create: byAction("create"),
    update: byAction("update"),
    unchanged: byAction("unchanged"),
    invalid: byAction("invalid"),
  };
}

function toRow(row: MockHistoryRow, withVolume: boolean): HistoryImportRow {
  return {
    row_number: row.rowNumber,
    key: row.key,
    action: actionOf(row),
    status: row.status,
    issues: row.issues,
    values: {
      sku_id: row.skuId,
      our_price: row.ourPrice,
      ...(withVolume ? { sales_volume: row.volume } : {}),
      prices: row.prices,
    },
  };
}

/** Сессия загрузки прошлой волны со страницей отчёта по фильтру. */
export function viewHistoryImport(
  record: MockHistoryImport,
  withVolume: boolean,
  filter: ImportRowFilter,
  page: number,
  pageSize: number,
): HistoryImportSession {
  const counts = historyCounts(record);
  const wanted = record.rows.filter((row) => {
    if (filter === "errors") return row.status === "error";
    if (filter === "warnings") return row.status === "warning";
    return true;
  });
  const paged = paginate(wanted, page, pageSize);
  return {
    id: record.id,
    kind: "history_wave",
    status: record.status === "discarded" ? "draft" : record.status,
    can_apply: record.status === "draft" && counts.errors_total === 0,
    file_name: record.fileName,
    file_size: record.fileSize,
    sheet_name: SHEET_NAME,
    header_row: HEADER_ROW,
    counts,
    columns: HISTORY_COLUMNS,
    file_issues: record.fileIssues,
    created_at: record.createdAt,
    expires_at: record.expiresAt,
    applied_at: record.appliedAt,
    basket_id: record.basketId,
    region_id: record.regionId,
    wave_date: record.waveDate,
    iso_year: record.isoYear,
    number: record.number,
    competitors: record.competitors,
    unknown_competitors: record.unknownCompetitors,
    result: record.result,
    rows: {
      filter,
      items: paged.items.map((row) => toRow(row, withVolume)),
      meta: paged.meta,
    },
  };
}
