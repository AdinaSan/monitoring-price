import type {
  BasketImportRow,
  BasketImportSession,
  ImportCounts,
  ImportIssue,
  ImportRowFilter,
  SkuImportSession,
} from "../types";
import { compareItems } from "./basket-compare";
import type { MockBasket, MockImport, MockImportRow, MockVersionItem } from "./baskets-state";
import { activeVersion } from "./baskets-views";
import { paginate } from "./common";
import { BASKET_COLUMNS, SKU_COLUMNS } from "./import-simulation";

type CountedRow = Pick<MockImportRow, "action" | "status" | "issues">;

/** Счётчики отчёта по строкам и замечаниям к файлу; годится для любого вида загрузки. */
export function countsOf(record: {
  rows: readonly CountedRow[];
  fileIssues: readonly ImportIssue[];
}): ImportCounts {
  const rows = record.rows;
  const fileWarnings = record.fileIssues.filter((item) => item.severity === "warning").length;
  const sum = (severity: "error" | "warning") =>
    rows.reduce(
      (total, row) => total + row.issues.filter((i) => i.severity === severity).length,
      0,
    );
  const byAction = (action: MockImportRow["action"]) =>
    rows.filter((row) => row.action === action).length;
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

function pageRows(record: MockImport, filter: ImportRowFilter, page: number, pageSize: number) {
  const wanted = record.rows.filter((row) => {
    if (filter === "errors") return row.status === "error";
    if (filter === "warnings") return row.status === "warning";
    return true;
  });
  return { filter, ...paginate(wanted, page, pageSize) };
}

const common = (record: MockImport) => ({
  id: record.id,
  kind: record.kind,
  status: record.status,
  can_apply: record.status === "draft" && countsOf(record).errors_total === 0,
  file_name: record.fileName,
  file_size: record.fileSize,
  sheet_name: "Лист1",
  header_row: 1,
  counts: countsOf(record),
  file_issues: record.fileIssues,
  created_at: record.createdAt,
  expires_at: record.expiresAt,
  applied_at: record.appliedAt,
});

/** Как изменятся наборы, если применить файл мока. */
const MOCK_SET_CHANGES: SkuImportSession["set_changes"] = [
  { set: "kvi", added: 5, removed: 3, kept: 27 },
  { set: "skvi", added: 0, removed: 0, kept: 6 },
  { set: "top", added: 2, removed: 0, kept: 8 },
  { set: "first_price", added: 0, removed: 1, kept: 2 },
];

export function viewSkuImport(
  record: MockImport,
  filter: ImportRowFilter,
  page: number,
  pageSize: number,
): SkuImportSession {
  const rows = pageRows(record, filter, page, pageSize);
  return {
    ...common(record),
    columns: SKU_COLUMNS,
    set_changes: MOCK_SET_CHANGES,
    result:
      record.status === "applied"
        ? {
            created: countsOf(record).create,
            updated: countsOf(record).update,
            unchanged: countsOf(record).unchanged,
          }
        : null,
    rows: {
      filter,
      meta: rows.meta,
      items: rows.items.flatMap((row) =>
        row.skuValues
          ? [
              {
                row_number: row.rowNumber,
                key: row.key,
                action: row.action,
                status: row.status,
                issues: row.issues,
                values: row.skuValues,
              },
            ]
          : [],
      ),
    },
  };
}

function viewBasketRow(row: MockImportRow, commercial: boolean): BasketImportRow {
  const source = row.item ?? row.previous;
  const prev = row.previous;
  const withCommercial = (item: MockVersionItem | null) =>
    commercial && item
      ? { sales_volume: item.salesVolume, purchase_price: item.purchasePrice }
      : {};
  return {
    row_number: row.rowNumber,
    key: row.key,
    action: row.action,
    status: row.status,
    issues: row.issues,
    values: {
      sku_id: row.skuId,
      sku_code: row.skuCode,
      name: row.name,
      catalog_name: row.name,
      our_price: source?.ourPrice ?? null,
      our_regular_price: source?.ourRegularPrice ?? null,
      our_promo_until: source?.ourPromoUntil ?? null,
      ...withCommercial(row.item),
      store_prices: [],
      previous:
        prev && row.action === "update"
          ? {
              our_price: prev.ourPrice,
              our_regular_price: prev.ourRegularPrice,
              our_promo_until: prev.ourPromoUntil,
              ...withCommercial(prev),
            }
          : null,
    },
  };
}

export function viewBasketImport(
  record: MockImport,
  basket: MockBasket,
  commercial: boolean,
  filter: ImportRowFilter,
  page: number,
  pageSize: number,
): BasketImportSession {
  const rows = pageRows(record, filter, page, pageSize);
  const base = activeVersion(basket);
  const nextItems = record.rows.flatMap((row) => (row.item ? [row.item] : []));
  const ref = (id: string | null) => {
    const found = basket.versions.find((item) => item.version.id === id);
    return found
      ? { id: found.version.id, version: found.version.version, status: found.version.status }
      : null;
  };
  const result = ref(record.resultVersionId);
  return {
    ...common(record),
    columns: BASKET_COLUMNS,
    basket_id: basket.id,
    store_columns: [],
    valid_from: record.validFrom,
    sales_period: {
      ...record.salesPeriod,
      header:
        record.salesPeriod.source === "file_header"
          ? (BASKET_COLUMNS.mapped[5]?.header ?? null)
          : null,
    },
    base_version: base
      ? { id: base.version.id, version: base.version.version, status: base.version.status }
      : null,
    comparison: compareItems(base?.items ?? [], nextItems, commercial),
    result: result
      ? {
          version: result,
          superseded_version: ref(record.supersededVersionId),
          items_count: nextItems.length,
        }
      : null,
    rows: {
      filter,
      meta: rows.meta,
      items: rows.items.map((row) => viewBasketRow(row, commercial)),
    },
  };
}
