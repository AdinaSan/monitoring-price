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

/** Наборы справочника в порядке показа. */
export const SKU_SETS = ["kvi", "skvi", "top", "first_price"] as const satisfies readonly SkuSet[];
