/** SKU будущего состава корзины с тем, что о нём известно в «Ценах и продажах». */
export interface DesiredSku {
  readonly skuId: string;
  readonly skuCode: string;
  readonly skuName: string;
  /** Объём продаж по сети; null — в «Продажах» SKU нет. */
  readonly salesQty: number | null;
  readonly purchasePrice: number | null;
}

/** Цена SKU в нашем магазине из «Цен и продаж». */
export interface DesiredStorePrice {
  readonly skuId: string;
  readonly ourStoreId: string;
  readonly price: number;
  readonly regularPrice: number | null;
  readonly promoUntil: string | null;
}

/** Строка версии корзины так, как она хранится. */
export interface CompositionItem {
  readonly skuId: string;
  readonly ourPrice: number | null;
  readonly ourRegularPrice: number | null;
  readonly ourPromoUntil: string | null;
  readonly salesQty: number;
  readonly purchasePrice: number | null;
}

export interface CompositionStorePrice {
  readonly skuId: string;
  readonly ourStoreId: string;
  readonly price: number;
  readonly regularPrice: number | null;
}

export interface Composition {
  readonly items: readonly CompositionItem[];
  readonly storePrices: readonly CompositionStorePrice[];
}

/**
 * Цена Korzinka «по корзине» (колонка «Розн цена Korzinka» в Excel и запасная цена PI) — та, что
 * стоит в большинстве наших магазинов; при равенстве — меньшая. Цен нет — null.
 */
export function representativePrice(
  prices: readonly DesiredStorePrice[],
): DesiredStorePrice | null {
  const counts = new Map<number, number>();
  for (const { price } of prices) {
    counts.set(price, (counts.get(price) ?? 0) + 1);
  }
  let best: number | null = null;
  for (const [price, count] of counts) {
    const bestCount = best === null ? 0 : (counts.get(best) ?? 0);
    if (
      count > bestCount ||
      (count === bestCount && best !== null && price < best)
    ) {
      best = price;
    }
  }
  return best === null
    ? null
    : (prices.find((entry) => entry.price === best) ?? null);
}

/** Состав версии из выбранных SKU и общих цен: порядок SKU сохраняется. */
export function buildComposition(
  skus: readonly DesiredSku[],
  prices: readonly DesiredStorePrice[],
): Composition {
  const bySku = new Map<string, DesiredStorePrice[]>();
  for (const price of prices) {
    const list = bySku.get(price.skuId);
    if (list) list.push(price);
    else bySku.set(price.skuId, [price]);
  }
  const items = skus.map((sku): CompositionItem => {
    const main = representativePrice(bySku.get(sku.skuId) ?? []);
    return {
      skuId: sku.skuId,
      ourPrice: main?.price ?? null,
      ourRegularPrice: main?.regularPrice ?? null,
      ourPromoUntil: main?.promoUntil ?? null,
      salesQty: sku.salesQty ?? 0,
      purchasePrice: sku.purchasePrice,
    };
  });
  const wanted = new Set(skus.map((sku) => sku.skuId));
  return {
    items,
    storePrices: prices
      .filter((price) => wanted.has(price.skuId))
      .map(({ skuId, ourStoreId, price, regularPrice }) => ({
        skuId,
        ourStoreId,
        price,
        regularPrice,
      })),
  };
}

/** Отпечаток состава: одинаковый у равных составов независимо от порядка цен магазинов. */
export function compositionSignature(composition: Composition): string {
  const prices = [...composition.storePrices]
    .map((price) => [
      price.skuId,
      price.ourStoreId,
      price.price,
      price.regularPrice,
    ])
    .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return JSON.stringify([
    composition.items.map((item) => [
      item.skuId,
      item.ourPrice,
      item.ourRegularPrice,
      item.ourPromoUntil,
      item.salesQty,
      item.purchasePrice,
    ]),
    prices,
  ]);
}

export interface CompositionCounts {
  /** SKU в составе. */
  skus: number;
  /** Без цены ни в одном нашем магазине: цену соберут, в индекс SKU не войдёт. */
  withoutPrice: number;
  /** Без объёма продаж: вес в индексе нулевой. */
  withoutSales: number;
}

export function compositionCounts(
  skus: readonly DesiredSku[],
  prices: readonly DesiredStorePrice[],
): CompositionCounts {
  const priced = new Set(prices.map((price) => price.skuId));
  return {
    skus: skus.length,
    withoutPrice: skus.filter((sku) => !priced.has(sku.skuId)).length,
    withoutSales: skus.filter((sku) => (sku.salesQty ?? 0) <= 0).length,
  };
}

/** Что изменится в составе при следующей сборке версии. */
export function compositionDiff(
  current: readonly string[],
  desired: readonly string[],
): { added: number; removed: number } {
  const now = new Set(current);
  const next = new Set(desired);
  return {
    added: desired.filter((id) => !now.has(id)).length,
    removed: current.filter((id) => !next.has(id)).length,
  };
}
