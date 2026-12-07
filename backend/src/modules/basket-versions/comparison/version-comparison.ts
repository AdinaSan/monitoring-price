import {
  BASKET_ITEM_LIMITS,
  PERCENT_SCALE,
} from '../basket-versions.constants';

/** Строка версии корзины для сравнения (из БД или из проверенного файла). */
export interface ComparableItem {
  readonly sku_id: string;
  readonly sku_code: string;
  readonly sku_name: string;
  readonly our_price: number | null;
  readonly our_regular_price: number | null;
  readonly our_promo_until: string | null;
  readonly sales_volume: number;
  readonly purchase_price: number | null;
}

export interface NumberChange {
  readonly before: number | null;
  readonly after: number | null;
  /** after − before; null, если одного из значений нет. */
  readonly delta: number | null;
  /** Изменение в % от before; null, если before нет или 0. */
  readonly delta_percent: number | null;
}

export interface DateChange {
  readonly before: string | null;
  readonly after: string | null;
}

export interface ItemChanges {
  our_price?: NumberChange;
  our_regular_price?: NumberChange;
  our_promo_until?: DateChange;
  sales_volume?: NumberChange;
  purchase_price?: NumberChange;
}

export interface ChangedItem {
  readonly sku_id: string;
  readonly sku_code: string;
  readonly sku_name: string;
  readonly changes: ItemChanges;
}

export interface ComparisonSummary {
  readonly items_before: number;
  readonly items_after: number;
  readonly added: number;
  readonly removed: number;
  readonly changed: number;
  readonly unchanged: number;
  readonly sales_volume_before: number;
  readonly sales_volume_after: number;
  readonly sales_volume_delta: number;
  readonly sales_volume_delta_percent: number | null;
}

export interface VersionComparison {
  readonly summary: ComparisonSummary;
  readonly added: ComparableItem[];
  readonly removed: ComparableItem[];
  readonly changed: ChangedItem[];
}

const DECIMAL_BASE = 10;
const PERCENT = 100;

export function roundTo(value: number, scale: number): number {
  const factor = DECIMAL_BASE ** scale;
  return Math.round(value * factor) / factor;
}

/** Изменение в процентах от `before` (1 знак); null, если базы нет. */
export function percentChange(before: number, after: number): number | null {
  return before === 0
    ? null
    : roundTo(((after - before) / before) * PERCENT, PERCENT_SCALE);
}

function numberChange(
  before: number | null,
  after: number | null,
  scale: number,
): NumberChange | undefined {
  if (before === after) {
    return undefined;
  }
  const both = before !== null && after !== null;
  return {
    before,
    after,
    delta: both ? roundTo(after - before, scale) : null,
    delta_percent: both ? percentChange(before, after) : null,
  };
}

/** Что изменилось в строке; пустой объект — ничего. */
export function itemChanges(
  before: ComparableItem,
  after: ComparableItem,
): ItemChanges {
  const changes: ItemChanges = {};
  const price = numberChange(before.our_price, after.our_price, 0);
  if (price !== undefined) {
    changes.our_price = price;
  }
  const regular = numberChange(
    before.our_regular_price,
    after.our_regular_price,
    0,
  );
  if (regular !== undefined) {
    changes.our_regular_price = regular;
  }
  if (before.our_promo_until !== after.our_promo_until) {
    changes.our_promo_until = {
      before: before.our_promo_until,
      after: after.our_promo_until,
    };
  }
  const volume = numberChange(
    before.sales_volume,
    after.sales_volume,
    BASKET_ITEM_LIMITS.SALES_VOLUME_SCALE,
  );
  if (volume !== undefined) {
    changes.sales_volume = volume;
  }
  const purchase = numberChange(
    before.purchase_price,
    after.purchase_price,
    BASKET_ITEM_LIMITS.PURCHASE_PRICE_SCALE,
  );
  if (purchase !== undefined) {
    changes.purchase_price = purchase;
  }
  return changes;
}

const totalVolume = (items: readonly ComparableItem[]) =>
  roundTo(
    items.reduce((sum, item) => sum + item.sales_volume, 0),
    BASKET_ITEM_LIMITS.SALES_VOLUME_SCALE,
  );

/**
 * Сравнение двух составов: добавленные и удалённые SKU, изменённые цены, срок РМ, объём
 * и закуп (с разницей и %), итог объёма продаж — сумма весов PI до и после.
 */
export function compareVersions(
  before: readonly ComparableItem[],
  after: readonly ComparableItem[],
): VersionComparison {
  const beforeBySku = new Map(before.map((item) => [item.sku_id, item]));
  const afterSkus = new Set(after.map((item) => item.sku_id));
  const added: ComparableItem[] = [];
  const changed: ChangedItem[] = [];
  for (const item of after) {
    const previous = beforeBySku.get(item.sku_id);
    if (previous === undefined) {
      added.push(item);
      continue;
    }
    const changes = itemChanges(previous, item);
    if (Object.keys(changes).length > 0) {
      changed.push({
        sku_id: item.sku_id,
        sku_code: item.sku_code,
        sku_name: item.sku_name,
        changes,
      });
    }
  }
  const removed = before.filter((item) => !afterSkus.has(item.sku_id));
  const volumeBefore = totalVolume(before);
  const volumeAfter = totalVolume(after);
  return {
    summary: {
      items_before: before.length,
      items_after: after.length,
      added: added.length,
      removed: removed.length,
      changed: changed.length,
      unchanged: after.length - added.length - changed.length,
      sales_volume_before: volumeBefore,
      sales_volume_after: volumeAfter,
      sales_volume_delta: roundTo(
        volumeAfter - volumeBefore,
        BASKET_ITEM_LIMITS.SALES_VOLUME_SCALE,
      ),
      sales_volume_delta_percent: percentChange(volumeBefore, volumeAfter),
    },
    added,
    removed,
    changed,
  };
}
