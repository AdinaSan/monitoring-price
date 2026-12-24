import type { components } from "@pm/api-client";

type Schemas = components["schemas"];

// ── Мастер корзины и состав из справочника ──
export type SetupBasketRequest = Schemas["SetupBasketRequest"];
export type BasketCompositionRequest = Schemas["BasketCompositionRequest"];
export type BasketCompositionState = Schemas["BasketCompositionState"];
export type CompositionCounts = Schemas["CompositionCounts"];
export type BasketChosenSku = Schemas["BasketChosenSku"];
export type SkuCodesFileResult = Schemas["SkuCodesFileResult"];
export type BasketKind = Schemas["BasketKind"];
export type BasketCompositionKind = Schemas["BasketCompositionKind"];
export type SkuSet = Schemas["SkuSet"];

/** Сколько SKU помещается в свой список корзины (`sku_ids`). */
export const COMPOSITION_LIST_MAX = 5000;

/** Заголовок единственной колонки файла со списком товаров: одинаков на всех языках. */
export const SKU_CODES_COLUMN = "Сап код";

/** Наборы справочника в порядке показа. */
export const SKU_SETS = ["kvi", "skvi", "top", "first_price"] as const satisfies readonly SkuSet[];
