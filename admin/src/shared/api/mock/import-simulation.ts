import type { ImportColumns, ImportIssue, ImportIssueCode, SkuImportRow } from "../types";
import { seedCategories, seedSkus } from "./catalog-seed";
import type { MockImportRow, MockVersionItem } from "./baskets-state";

/** Колонки шаблона upd.xlsx (Q-03, Q-04), как их узнаёт бэкенд. */
export const BASKET_COLUMNS: ImportColumns = {
  mapped: [
    { key: "sku_code", letter: "A", header: "Сап код" },
    { key: "name", letter: "B", header: "Наименование SKU" },
    { key: "our_price", letter: "C", header: "Розн цена Korzinka" },
    { key: "our_regular_price", letter: "D", header: "Цена без промо Korzinka" },
    { key: "our_promo_until", letter: "E", header: "Период действия промо (вкл-но)" },
    { key: "sales_volume", letter: "F", header: "Объём продаж 12.09 - 22.09" },
    { key: "purchase_price", letter: "G", header: "Закупочная цена" },
  ],
  ignored: [
    { letter: "H", header: "КМ" },
    { letter: "I", header: "Оборот" },
  ],
  missing: [],
};

export const SKU_COLUMNS: ImportColumns = {
  mapped: [
    { key: "code", letter: "A", header: "Код SAP" },
    { key: "name", letter: "B", header: "Наименование" },
    { key: "category_sap_code", letter: "C", header: "Код категории SAP" },
    { key: "brand", letter: "D", header: "Бренд" },
    { key: "pack_qty", letter: "E", header: "Фасовка, количество" },
    { key: "pack_unit", letter: "F", header: "Фасовка, единица" },
    { key: "ean", letter: "G", header: "Штрихкод EAN" },
    { key: "sets", letter: "H", header: "Набор" },
  ],
  ignored: [{ letter: "I", header: "Комментарий" }],
  missing: ["spec", "km_number"],
};

export const HEADER_PERIOD = {
  from: "2026-09-12",
  to: "2026-09-22",
  header: "Объём продаж 12.09 - 22.09",
};
const FIRST_DATA_ROW = 2;
const BASKET_ROWS = 26;
const SKU_ROWS = 18;
const SAMPLE_OFFSET = 3;

type Place = { column: string; header: string; cell: string | null } | null;

function issue(
  code: ImportIssueCode,
  severity: ImportIssue["severity"],
  place: Place,
  params: ImportIssue["params"] = {},
): ImportIssue {
  return {
    severity,
    code,
    column: place?.column ?? null,
    header: place?.header ?? null,
    cell: place?.cell ?? null,
    params,
  };
}

const error = (code: ImportIssueCode, place: Place, params?: ImportIssue["params"]) =>
  issue(code, "error", place, params);
const warning = (code: ImportIssueCode, place: Place, params?: ImportIssue["params"]) =>
  issue(code, "warning", place, params);

function rowStatus(issues: readonly ImportIssue[]): MockImportRow["status"] {
  if (issues.some((item) => item.severity === "error")) return "error";
  return issues.length > 0 ? "warning" : "ok";
}

/** Нарушения, которые мок подмешивает в файл с «error» в имени: номер строки → замечания. */
function basketIssues(row: number, item: MockVersionItem, withErrors: boolean): ImportIssue[] {
  const price: Place = { column: "our_price", header: "Розн цена Korzinka", cell: `C${row}` };
  const purchase: Place = { column: "purchase_price", header: "Закупочная цена", cell: `G${row}` };
  const code: Place = { column: "sku_code", header: "Сап код", cell: `A${row}` };
  const list: ImportIssue[] = [];
  if (withErrors && row === 14) list.push(error("must_be_positive", price));
  if (withErrors && row === 19) {
    list.push(error("sku_not_found", code, { code: "119999" }));
  }
  if (withErrors && row === 24)
    list.push(error("duplicate_in_file", code, { code: item.skuCode, first_row: 8 }));
  if (row === 6) list.push(warning("purchase_price_missing", purchase));
  if (row === 9) {
    list.push(
      warning("price_change_over_threshold", price, {
        previous: 12_900,
        current: 19_900,
        change_percent: 54,
        threshold_percent: 30,
      }),
    );
  }
  if (row === 17)
    list.push(
      warning("sales_volume_zero", {
        column: "sales_volume",
        header: BASKET_COLUMNS.mapped[5]?.header ?? "",
        cell: `F${row}`,
      }),
    );
  return list;
}

/** Строки отчёта загрузки версии корзины: SKU каталога, сопоставленные с активной версией. */
export function simulateBasketRows(
  withErrors: boolean,
  active: readonly MockVersionItem[],
): MockImportRow[] {
  const skus = seedSkus(seedCategories()).slice(SAMPLE_OFFSET, SAMPLE_OFFSET + BASKET_ROWS);
  return skus.map((sku, index) => {
    const rowNumber = index + FIRST_DATA_ROW;
    const previous = active.find((item) => item.skuId === sku.id) ?? null;
    const price = 10_900 + (index % 8) * 1_500;
    const item: MockVersionItem = {
      id: `${sku.id}-new`,
      skuId: sku.id,
      skuCode: sku.code,
      skuName: sku.name,
      ourPrice: price,
      ourRegularPrice: price,
      ourPromoUntil: null,
      salesVolume: rowNumber === 17 ? 0 : 900 + index * 137,
      purchasePrice: rowNumber === 6 ? null : Math.round(price * 0.8),
    };
    const issues = basketIssues(rowNumber, item, withErrors);
    const invalid = issues.some((entry) => entry.severity === "error");
    const same = previous?.ourPrice === item.ourPrice && previous.salesVolume === item.salesVolume;
    return {
      rowNumber,
      key: sku.code,
      action: invalid ? "invalid" : previous ? (same ? "unchanged" : "update") : "create",
      status: rowStatus(issues),
      issues,
      name: sku.name,
      skuId: sku.id,
      skuCode: sku.code,
      item: invalid ? null : item,
      previous,
      skuValues: null,
    };
  });
}

function skuIssues(row: number, code: string, withErrors: boolean): ImportIssue[] {
  const at = (column: string, header: string, letter: string): Place => ({
    column,
    header,
    cell: `${letter}${row}`,
  });
  if (!withErrors) return [];
  if (row === 5) return [error("invalid_ean", at("ean", "Штрихкод EAN", "G"))];
  if (row === 9)
    return [error("duplicate_in_file", at("code", "Код SAP", "A"), { code, first_row: 3 })];
  if (row === 12)
    return [
      error("category_not_found", at("category_sap_code", "Код категории SAP", "C"), {
        code: "9999",
      }),
    ];
  if (row === 15) return [error("pack_incomplete", at("pack_qty", "Фасовка, количество", "E"))];
  return [];
}

/** Строки отчёта загрузки справочника SKU. */
export function simulateSkuRows(withErrors: boolean): MockImportRow[] {
  const categories = seedCategories();
  const skus = seedSkus(categories).slice(0, SKU_ROWS);
  return skus.map((sku, index) => {
    const rowNumber = index + FIRST_DATA_ROW;
    const issues = skuIssues(rowNumber, sku.code, withErrors);
    const invalid = issues.length > 0;
    const values: SkuImportRow["values"] = {
      code: sku.code,
      name: sku.name,
      category_sap_code: sku.category?.sap_code ?? null,
      category_name: null,
      brand: sku.brand,
      pack_qty: sku.pack_qty,
      pack_unit: sku.pack_unit,
      spec: sku.spec,
      ean: sku.ean,
      km_number: sku.km_number,
      sets: sku.sets.length > 0 ? sku.sets : null,
    };
    return {
      rowNumber,
      key: sku.code,
      action: invalid
        ? "invalid"
        : index % 4 === 0
          ? "create"
          : index % 3 === 0
            ? "update"
            : "unchanged",
      status: rowStatus(issues),
      issues,
      name: sku.name,
      skuId: sku.id,
      skuCode: sku.code,
      item: null,
      previous: null,
      skuValues: values,
    };
  });
}

export function headerPeriodIssue(): ImportIssue {
  return warning("sales_period_from_header", null, {
    from: HEADER_PERIOD.from,
    to: HEADER_PERIOD.to,
    header: HEADER_PERIOD.header,
  });
}

export function skuFileIssues(): ImportIssue[] {
  return [
    warning("column_missing", { column: "spec", header: "Что искать (спецификация)", cell: null }),
  ];
}
