import type { BasketItemChanges, BasketVersionComparison, NumberChange } from "../types";
import type { MockVersion, MockVersionItem } from "./baskets-state";
import { snapshot } from "./baskets-views";

const PERCENT = 100;

function change(before: number | null, after: number | null): NumberChange | undefined {
  if (before === after) return undefined;
  const delta = before !== null && after !== null ? after - before : null;
  const percent = delta !== null && before ? (delta / before) * PERCENT : null;
  return { before, after, delta, delta_percent: percent };
}

function itemChanges(from: MockVersionItem, to: MockVersionItem, commercial: boolean) {
  const result: BasketItemChanges = {};
  const price = change(from.ourPrice, to.ourPrice);
  const regular = change(from.ourRegularPrice, to.ourRegularPrice);
  if (price) result.our_price = price;
  if (regular) result.our_regular_price = regular;
  if (from.ourPromoUntil !== to.ourPromoUntil) {
    result.our_promo_until = { before: from.ourPromoUntil, after: to.ourPromoUntil };
  }
  if (commercial) {
    const volume = change(from.salesVolume, to.salesVolume);
    const purchase = change(from.purchasePrice, to.purchasePrice);
    if (volume) result.sales_volume = volume;
    if (purchase) result.purchase_price = purchase;
  }
  return result;
}

const sumVolume = (items: readonly MockVersionItem[]) =>
  items.reduce((total, item) => total + item.salesVolume, 0);

/** Сравнение двух составов: добавленные, удалённые и изменённые SKU, итог объёма продаж. */
export function compareItems(
  from: readonly MockVersionItem[],
  to: readonly MockVersionItem[],
  commercial: boolean,
): Pick<BasketVersionComparison, "summary" | "added" | "removed" | "changed"> {
  const fromBySku = new Map(from.map((item) => [item.skuId, item]));
  const toBySku = new Map(to.map((item) => [item.skuId, item]));
  const added = to.filter((item) => !fromBySku.has(item.skuId));
  const removed = from.filter((item) => !toBySku.has(item.skuId));
  const changed = to.flatMap((item) => {
    const before = fromBySku.get(item.skuId);
    const changes = before ? itemChanges(before, item, commercial) : {};
    return before && Object.keys(changes).length > 0
      ? [{ sku_id: item.skuId, sku_code: item.skuCode, sku_name: item.skuName, changes }]
      : [];
  });
  const before = sumVolume(from);
  const after = sumVolume(to);
  return {
    summary: {
      items_before: from.length,
      items_after: to.length,
      added: added.length,
      removed: removed.length,
      changed: changed.length,
      unchanged: to.length - added.length - changed.length,
      ...(commercial
        ? {
            sales_volume_before: before,
            sales_volume_after: after,
            sales_volume_delta: after - before,
            sales_volume_delta_percent: before ? ((after - before) / before) * PERCENT : null,
          }
        : {}),
    },
    added: added.map((item) => snapshot(item, commercial)),
    removed: removed.map((item) => snapshot(item, commercial)),
    changed,
  };
}

export function compareVersions(
  from: MockVersion,
  to: MockVersion,
  commercial: boolean,
): BasketVersionComparison {
  const ref = (item: MockVersion) => ({
    id: item.version.id,
    version: item.version.version,
    status: item.version.status,
  });
  return {
    ...compareItems(from.items, to.items, commercial),
    from_version: ref(from),
    to_version: ref(to),
  };
}
