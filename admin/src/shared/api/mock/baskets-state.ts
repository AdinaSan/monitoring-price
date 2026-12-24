import type {
  Basket,
  BasketSchedule,
  BasketVersion,
  ImportIssue,
  ImportRowAction,
  ImportRowStatus,
  SkuImportRow,
  Wave,
} from "../types";

/** Позиция версии корзины: объём продаж и закупка хранятся рядом, наружу — только с правом `purchase_price.view`. */
export interface MockVersionItem {
  id: string;
  skuId: string;
  skuCode: string;
  skuName: string;
  ourPrice: number | null;
  ourRegularPrice: number | null;
  ourPromoUntil: string | null;
  salesVolume: number;
  purchasePrice: number | null;
}

export interface MockVersion {
  version: BasketVersion;
  items: MockVersionItem[];
}

export interface MockBasket {
  id: string;
  code: string;
  name: string;
  /** Постоянная или разовая; не задано — постоянная. */
  kind?: Basket["kind"];
  /** Откуда состав; не задано — из файла. */
  composition?: Basket["composition"];
  setCode?: Basket["set_code"];
  /** Свой список SKU (`composition = list`). */
  skuIds?: string[];
  description: string | null;
  owner: Basket["owner"];
  /** Операторы корзины: делят маркеты без закреплённого оператора. */
  operatorIds: string[];
  schedule: BasketSchedule | null;
  competitorChainIds: string[];
  storeIds: string[];
  versions: MockVersion[];
  waves: Wave[];
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Строка отчёта загрузки в памяти мока: значения базовой формы + замечания. */
export interface MockImportRow {
  rowNumber: number;
  key: string | null;
  action: ImportRowAction;
  status: ImportRowStatus;
  issues: ImportIssue[];
  name: string | null;
  skuId: string | null;
  skuCode: string | null;
  item: MockVersionItem | null;
  previous: MockVersionItem | null;
  /** Значения строки загрузки справочника SKU; у загрузки версии корзины — `null`. */
  skuValues: SkuImportRow["values"] | null;
}

export interface MockImport {
  id: string;
  kind: "sku_catalog" | "basket_version";
  basketId: string | null;
  status: "draft" | "applied" | "discarded" | "expired";
  fileName: string;
  fileSize: number;
  createdAt: string;
  expiresAt: string;
  appliedAt: string | null;
  validFrom: string;
  salesPeriod: { from: string | null; to: string | null; source: "form" | "file_header" | null };
  rows: MockImportRow[];
  fileIssues: ImportIssue[];
  outdated: boolean;
  resultVersionId: string | null;
  supersededVersionId: string | null;
}

/** Опорный магазин Korzinka корзины в регионе. */
export interface MockRegionStore {
  basketId: string;
  regionId: string;
  ourStoreId: string;
}

/** Постоянное закрепление «маркет → оператор»: действует во всех корзинах. */
export interface MockStorePin {
  id: string;
  operatorId: string;
  createdAt: string;
}

export interface BasketsState {
  baskets: MockBasket[];
  /** Закрепления по id маркета. */
  storePins: Map<string, MockStorePin>;
  imports: MockImport[];
  regionStores: MockRegionStore[];
}

export const MOCK_TODAY = "2026-12-06";
