import type { TFunction } from "i18next";
import type { PricingSheet } from "@/shared/api";

/** Имена листов и колонок файла: одинаковы во всех языках интерфейса, поэтому в тексты подставляются. */
export const FILE_NAMES = {
  prices_sheet: "Цены",
  sales_sheet: "Продажи",
  purchase_column: "Закупочная цена",
  sets_column: "Набор",
} as const;

const SHEET_FILE_NAME = {
  prices: FILE_NAMES.prices_sheet,
  sales: FILE_NAMES.sales_sheet,
} as const satisfies Record<PricingSheet, string>;

/** «Лист «Цены»» на языке интерфейса. */
export function sheetLabel(t: TFunction, sheet: PricingSheet): string {
  return t("sku_pricing.sheet", { name: SHEET_FILE_NAME[sheet] });
}
