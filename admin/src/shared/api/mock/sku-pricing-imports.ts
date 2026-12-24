import type { AdminApi } from "../admin-api";
import type {
  ImportCounts,
  ImportIssue,
  ImportRowFilter,
  ImportStatus,
  PricingSheet,
  PricingSheetReport,
  SkuPricingImportResult,
  SkuPricingImportRow,
  SkuPricingImportSession,
} from "../types";
import { importGoneError, importHasErrorsError, importOutdatedError } from "./basket-errors";
import type { CatalogState } from "./catalog-state";
import { MOCK_NOW_ISO, paginate, seedId } from "./common";
import { requireSuper, type MockContext } from "./context";
import { notFoundError } from "./errors";
import { assertFile } from "./import-file-guard";
import { MOCK_TEMPLATE_NAMES, mockTemplateFile } from "./import-template";
import type { LocationState } from "./locations-state";
import {
  PRICE_SHEET_COLUMNS,
  SALES_SHEET_COLUMNS,
  simulatePriceRows,
  simulateSalesRows,
} from "./sku-pricing-import-sim";
import { priceKey, type SkuPricingState } from "./sku-pricing-state";

type PricingImportHandlers = Pick<
  AdminApi,
  | "downloadSkuPricingTemplate"
  | "uploadSkuPricingImport"
  | "getSkuPricingImport"
  | "applySkuPricingImport"
  | "discardSkuPricingImport"
>;

interface PricingImport {
  id: string;
  status: ImportStatus | "discarded";
  fileName: string;
  fileSize: number;
  createdAt: string;
  expiresAt: string;
  appliedAt: string | null;
  period: SkuPricingImportSession["sales_period"];
  rows: SkuPricingImportRow[];
  result: SkuPricingImportResult | null;
}

const K_PRICING_IMPORT = 61;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const ERROR_MARK = "error";
const OUTDATED_MARK = "outdated";
const SHEET_NAME: Record<PricingSheet, string> = { prices: "Цены", sales: "Продажи" };
const PERIOD_MISSING: ImportIssue = {
  severity: "warning",
  code: "sales_period_missing",
  column: "sales_volume",
  header: "Объём продаж*",
  cell: "B1",
  params: {},
};
const FIRST_PAGE = { page: 1, pageSize: 20, filter: "all" } as const;

const rowsOf = (record: PricingImport, sheet: PricingSheet) =>
  record.rows.filter((row) => row.values.sheet === sheet);
const byAction = (
  rows: readonly SkuPricingImportRow[],
  action: SkuPricingImportRow["action"],
): number => rows.filter((row) => row.action === action).length;

function countsOf(record: PricingImport): ImportCounts {
  const { rows } = record;
  const sum = (severity: ImportIssue["severity"]) =>
    rows.reduce(
      (total, row) => total + row.issues.filter((item) => item.severity === severity).length,
      0,
    );
  return {
    rows_total: rows.length,
    rows_with_errors: rows.filter((row) => row.status === "error").length,
    rows_with_warnings: rows.filter((row) => row.status === "warning").length,
    errors_total: sum("error"),
    warnings_total: sum("warning") + (record.period?.from ? 0 : 1),
    create: byAction(rows, "create"),
    update: byAction(rows, "update"),
    unchanged: byAction(rows, "unchanged"),
    invalid: byAction(rows, "invalid"),
  };
}

function sheetReport(record: PricingImport, sheet: PricingSheet): PricingSheetReport {
  const rows = rowsOf(record, sheet);
  return {
    sheet,
    sheet_name: SHEET_NAME[sheet],
    header_row: 1,
    rows_total: rows.length,
    rows_with_errors: rows.filter((row) => row.status === "error").length,
    create: byAction(rows, "create"),
    update: byAction(rows, "update"),
    unchanged: byAction(rows, "unchanged"),
    columns: sheet === "prices" ? PRICE_SHEET_COLUMNS : SALES_SHEET_COLUMNS,
  };
}

const codesOf = (record: PricingImport, code: ImportIssue["code"]) =>
  record.rows.flatMap((row) =>
    row.issues.some((item) => item.code === code)
      ? [(code === "our_store_not_found" ? row.values.store_code : row.values.sku_code) ?? ""]
      : [],
  );

function view(
  record: PricingImport,
  filter: ImportRowFilter,
  page: number,
  pageSize: number,
): SkuPricingImportSession {
  const counts = countsOf(record);
  const wanted = record.rows.filter(
    (row) =>
      filter === "all" || (filter === "errors" ? row.status === "error" : row.status === "warning"),
  );
  return {
    id: record.id,
    kind: "sku_pricing",
    status: record.status === "discarded" ? "draft" : record.status,
    can_apply: record.status === "draft" && counts.errors_total === 0,
    file_name: record.fileName,
    file_size: record.fileSize,
    sheet_name: Object.values(SHEET_NAME).join(", "),
    header_row: 1,
    counts,
    columns: PRICE_SHEET_COLUMNS,
    file_issues: record.period?.from ? [] : [PERIOD_MISSING],
    created_at: record.createdAt,
    expires_at: record.expiresAt,
    applied_at: record.appliedAt,
    sheets: [sheetReport(record, "prices"), sheetReport(record, "sales")],
    sales_period: record.period,
    keeps_purchase: false,
    unknown_store_codes: codesOf(record, "our_store_not_found"),
    unknown_sku_codes: codesOf(record, "sku_not_found"),
    result: record.result,
    rows: { filter, ...paginate(wanted, page, pageSize) },
  };
}

function applyRows(record: PricingImport, state: SkuPricingState): SkuPricingImportResult {
  for (const { values } of record.rows) {
    if (values.sku_id === null) continue;
    if (values.sheet === "prices" && values.our_store_id !== null && values.price !== null) {
      state.prices.set(priceKey(values.our_store_id, values.sku_id), {
        price: values.price,
        regularPrice: values.regular_price,
        promoUntil: values.promo_until,
        updatedAt: MOCK_NOW_ISO,
      });
    }
    if (values.sheet === "sales") {
      state.sales.set(values.sku_id, {
        volume: values.sales_volume ?? 0,
        purchasePrice: values.purchase_price ?? null,
        periodFrom: record.period?.from ?? null,
        periodTo: record.period?.to ?? null,
        updatedAt: MOCK_NOW_ISO,
      });
    }
  }
  const written = (sheet: PricingSheet) => ({
    created: byAction(rowsOf(record, sheet), "create"),
    updated: byAction(rowsOf(record, sheet), "update"),
    unchanged: byAction(rowsOf(record, sheet), "unchanged"),
  });
  return { prices: written("prices"), sales: written("sales") };
}

/** Загрузка «Цен и продаж» в памяти: «error» в имени файла — ошибки, «outdated» — `IMPORT_OUTDATED`. */
export function createSkuPricingImportHandlers(
  ctx: MockContext,
  catalog: CatalogState,
  locations: LocationState,
  state: SkuPricingState,
): PricingImportHandlers {
  const imports: PricingImport[] = [];
  const find = (id: string): PricingImport => {
    const found = imports.find((item) => item.id === id);
    if (!found) throw notFoundError();
    return found;
  };

  return {
    downloadSkuPricingTemplate: async () => {
      await ctx.pause();
      requireSuper(ctx);
      return mockTemplateFile(MOCK_TEMPLATE_NAMES.pricing);
    },
    uploadSkuPricingImport: async (upload) => {
      await ctx.pause();
      requireSuper(ctx);
      assertFile(upload.file);
      const from = upload.sales_period_from ?? null;
      const record: PricingImport = {
        id: seedId(K_PRICING_IMPORT, imports.length + 1),
        status: "draft",
        fileName: upload.file.name,
        fileSize: upload.file.size,
        createdAt: new Date(ctx.now()).toISOString(),
        expiresAt: new Date(ctx.now() + SESSION_TTL_MS).toISOString(),
        appliedAt: null,
        period: {
          from,
          to: upload.sales_period_to ?? null,
          source: from === null ? null : "form",
          header: "Объём продаж*",
        },
        rows: [
          ...simulatePriceRows(
            catalog,
            locations,
            state,
            upload.file.name.toLowerCase().includes(ERROR_MARK),
          ),
          ...simulateSalesRows(catalog, state),
        ],
        result: null,
      };
      imports.push(record);
      return view(record, FIRST_PAGE.filter, FIRST_PAGE.page, FIRST_PAGE.pageSize);
    },
    getSkuPricingImport: async (importId, { page, pageSize, filter }) => {
      await ctx.pause();
      requireSuper(ctx);
      return view(find(importId), filter, page, pageSize);
    },
    applySkuPricingImport: async (importId) => {
      await ctx.pause();
      requireSuper(ctx);
      const record = find(importId);
      if (record.status === "discarded") throw importGoneError("IMPORT_DISCARDED");
      if (record.status !== "applied") {
        if (countsOf(record).errors_total > 0) throw importHasErrorsError();
        if (record.fileName.toLowerCase().includes(OUTDATED_MARK)) {
          throw importOutdatedError({ reason: "sku_archived" });
        }
        record.result = applyRows(record, state);
        record.status = "applied";
        record.appliedAt = MOCK_NOW_ISO;
      }
      return view(record, FIRST_PAGE.filter, FIRST_PAGE.page, FIRST_PAGE.pageSize);
    },
    discardSkuPricingImport: async (importId) => {
      await ctx.pause();
      requireSuper(ctx);
      const record = find(importId);
      if (record.status !== "applied") record.status = "discarded";
    },
  };
}
