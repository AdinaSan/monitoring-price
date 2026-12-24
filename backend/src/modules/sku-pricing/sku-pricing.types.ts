/** Цена SKU в нашем магазине. */
export interface StorePriceValues {
  readonly price: number;
  readonly regularPrice: number | null;
  readonly promoUntil: string | null;
}

export interface StorePriceEntry extends StorePriceValues {
  readonly ourStoreId: string;
  readonly skuId: string;
}

/** Продажи и закуп SKU по сети. */
export interface SalesValues {
  readonly salesQty: number;
  readonly purchasePrice: number | null;
  readonly periodFrom: string | null;
  readonly periodTo: string | null;
}

export interface SalesEntry extends SalesValues {
  readonly skuId: string;
}

/** Кто и когда записывает. */
export interface WriteStamp {
  readonly actorId: string;
  readonly now: Date;
}

export const priceKey = (ourStoreId: string, skuId: string): string =>
  `${ourStoreId}:${skuId}`;

export function samePrice(
  left: StorePriceValues,
  right: StorePriceValues,
): boolean {
  return (
    left.price === right.price &&
    left.regularPrice === right.regularPrice &&
    left.promoUntil === right.promoUntil
  );
}

export function sameSales(left: SalesValues, right: SalesValues): boolean {
  return (
    left.salesQty === right.salesQty &&
    left.purchasePrice === right.purchasePrice &&
    left.periodFrom === right.periodFrom &&
    left.periodTo === right.periodTo
  );
}
