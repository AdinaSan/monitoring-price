import type { BasketCompositionRequest, CompositionCounts, Sku, SkuSet } from "../types";
import type { MockBasket, MockVersion, MockVersionItem } from "./baskets-state";
import { MOCK_NOW_ISO } from "./common";

/** Справочник SKU для сборки состава: наборы, цена Korzinka и продажи из «Цен и продаж». */
export interface CompositionCatalog {
  skus: () => readonly Sku[];
  setsOf: (sku: Sku) => readonly SkuSet[];
  /** Цена Korzinka; `null` — цены нет ни в одном нашем магазине. */
  priceOf: (sku: Sku) => number | null;
  /** Объём продаж; `null` — в «Продажах» SKU нет. */
  salesOf: (sku: Sku) => number | null;
}

type Source = Pick<BasketCompositionRequest, "composition" | "set_code" | "sku_ids">;

/** Действующие SKU источника: набора — по названию, списка — в порядке выбора. */
export function skusOfSource(catalog: CompositionCatalog, source: Source): Sku[] {
  const active = catalog.skus().filter((sku) => sku.archived_at === null);
  if (source.composition === "set") {
    const set = source.set_code;
    return active
      .filter((sku) => set !== undefined && catalog.setsOf(sku).includes(set))
      .sort((a, b) => a.name.localeCompare(b.name, "ru"));
  }
  if (source.composition === "list") {
    const byId = new Map(active.map((sku) => [sku.id, sku]));
    return (source.sku_ids ?? []).flatMap((id) => byId.get(id) ?? []);
  }
  return [];
}

export function countsOf(catalog: CompositionCatalog, skus: readonly Sku[]): CompositionCounts {
  return {
    skus: skus.length,
    without_price: skus.filter((sku) => catalog.priceOf(sku) === null).length,
    without_sales: skus.filter((sku) => (catalog.salesOf(sku) ?? 0) <= 0).length,
  };
}

function itemsOf(catalog: CompositionCatalog, skus: readonly Sku[], nextId: () => string) {
  return skus.map((sku): MockVersionItem => ({
    id: nextId(),
    skuId: sku.id,
    skuCode: sku.code,
    skuName: sku.name,
    ourPrice: catalog.priceOf(sku),
    ourRegularPrice: catalog.priceOf(sku),
    ourPromoUntil: null,
    salesVolume: catalog.salesOf(sku) ?? 0,
    purchasePrice: null,
  }));
}

const signature = (items: readonly MockVersionItem[]) =>
  JSON.stringify(items.map((item) => [item.skuId, item.ourPrice, item.salesVolume]));

export function sourceOf(row: MockBasket): Source {
  return {
    composition: row.composition ?? "file",
    set_code: row.setCode ?? undefined,
    sku_ids: row.skuIds,
  };
}

/** Что изменится в составе при следующей сборке; `null` — состав из файла. */
export function pendingOf(catalog: CompositionCatalog, row: MockBasket) {
  if ((row.composition ?? "file") === "file") return null;
  const next = skusOfSource(catalog, sourceOf(row));
  const current = row.versions.find((item) => item.version.status === "active")?.items ?? [];
  const now = new Set(current.map((item) => item.skuId));
  const wanted = new Set(next.map((sku) => sku.id));
  const nextItems = itemsOf(catalog, next, () => "");
  return {
    added: next.filter((sku) => !now.has(sku.id)).length,
    removed: current.filter((item) => !wanted.has(item.skuId)).length,
    values_changed: signature(current) !== signature(nextItems),
  };
}

/** Собирает новую активную версию из справочника, если состав изменился; пустой источник версию не меняет. */
export function rebuildVersion(
  catalog: CompositionCatalog,
  row: MockBasket,
  actor: { id: string; full_name: string },
  nextId: () => string,
): void {
  if ((row.composition ?? "file") === "file") return;
  const skus = skusOfSource(catalog, sourceOf(row));
  if (skus.length === 0) return;
  const items = itemsOf(catalog, skus, nextId);
  const active = row.versions.find((item) => item.version.status === "active");
  if (active && signature(active.items) === signature(items)) return;
  if (active) active.version.status = "superseded";
  const created: MockVersion = {
    items,
    version: {
      id: nextId(),
      basket_id: row.id,
      version: Math.max(0, ...row.versions.map((item) => item.version.version)) + 1,
      status: "active",
      valid_from: MOCK_NOW_ISO.slice(0, 10),
      sales_period_from: null,
      sales_period_to: null,
      items_count: items.length,
      sales_volume_total: items.reduce((sum, item) => sum + item.salesVolume, 0),
      source_file_name: null,
      import_id: null,
      created_at: MOCK_NOW_ISO,
      created_by: actor,
      activated_at: MOCK_NOW_ISO,
      activated_by: actor,
    },
  };
  row.versions.unshift(created);
}
