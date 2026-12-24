import {
  COMPOSITION_LIST_MAX,
  SKU_SETS,
  type BasketCompositionRequest,
  type BasketKind,
  type Sku,
  type SkuSet,
} from "@/shared/api";

/** Набор регулярной корзины: набор справочника или свой список SKU. */
export const OWN_SET = "own";
export type SetChoice = SkuSet | typeof OWN_SET;
export const SET_CHOICES: readonly SetChoice[] = [...SKU_SETS, OWN_SET];

/** Отмеченный SKU; категория нужна для счётчика «k из n» у свёрнутой категории. */
export interface ChosenSku {
  id: string;
  categoryId: string | null;
}

export interface Goods {
  set: SetChoice | null;
  skus: readonly ChosenSku[];
}

export const EMPTY_GOODS: Goods = { set: null, skus: [] };

export const toChosen = (sku: Pick<Sku, "id" | "category">): ChosenSku => ({
  id: sku.id,
  categoryId: sku.category?.id ?? null,
});

/** Набор справочника, если состав берётся из него. */
export function directorySet(kind: BasketKind, goods: Goods): SkuSet | null {
  return kind === "regular" && goods.set !== null && goods.set !== OWN_SET ? goods.set : null;
}

/** Товары выбирают списком: разовая корзина или «Свой набор». */
export function isOwnList(kind: BasketKind, goods: Goods): boolean {
  return kind === "once" || goods.set === OWN_SET;
}

/** Выбор → источник состава API; `null` — ещё нечего отправлять. */
export function goodsRequest(kind: BasketKind, goods: Goods): BasketCompositionRequest | null {
  const set = directorySet(kind, goods);
  if (set !== null) return { composition: "set", set_code: set };
  return isOwnList(kind, goods) && goods.skus.length > 0
    ? { composition: "list", sku_ids: goods.skus.map((sku) => sku.id) }
    : null;
}

export type GoodsProblem = "err_set" | "err_skus" | "err_over_limit";

/** Чего не хватает в выборе товаров: ключ текста в разделе словаря `basket_wizard`. */
export function goodsProblem(kind: BasketKind, goods: Goods): GoodsProblem | null {
  if (!isOwnList(kind, goods)) return goods.set === null ? "err_set" : null;
  if (goods.skus.length === 0) return "err_skus";
  return goods.skus.length > COMPOSITION_LIST_MAX ? "err_over_limit" : null;
}

export function addSkus(
  current: readonly ChosenSku[],
  added: readonly ChosenSku[],
): readonly ChosenSku[] {
  const known = new Set(current.map((sku) => sku.id));
  return [...current, ...added.filter((sku) => !known.has(sku.id))];
}

export function removeSkus(
  current: readonly ChosenSku[],
  ids: readonly string[],
): readonly ChosenSku[] {
  const removed = new Set(ids);
  return current.filter((sku) => !removed.has(sku.id));
}

/** Состояние флажка группы: всё, часть или ничего. */
export function groupState(selected: number, total: number): boolean | "indeterminate" {
  if (selected === 0) return false;
  return selected >= total ? true : "indeterminate";
}
