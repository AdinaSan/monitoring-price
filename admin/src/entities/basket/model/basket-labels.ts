import type { TFunction } from "i18next";
import type { Basket, Frequency, SkuSet } from "@/shared/api";

/** Название набора справочника: «KVI», «First Price». */
export function setName(set: SkuSet, t: TFunction): string {
  return t(`sku_sets.name_${set}`);
}

/** Повтор словами: «каждую неделю»; регулярная без повтора — «запуск вручную», разовая — «один раз». */
export function repeatTerms(kind: Basket["kind"], frequency: Frequency, t: TFunction): string {
  return t(kind === "once" ? "basket_wizard.terms_single" : `basket_wizard.terms_${frequency}`);
}

/** Откуда состав корзины: «Набор KVI», «Свой список», «Файл корзины»; без версии у файла — товаров ещё нет. */
export function goodsSource(
  basket: Pick<Basket, "composition" | "set_code" | "active_version">,
  t: TFunction,
): string {
  if (basket.set_code !== null) {
    return t("basket_wizard.source_set", { set: setName(basket.set_code, t) });
  }
  if (basket.composition === "list") return t("basket_wizard.source_list");
  return t(
    basket.active_version === null ? "basket_wizard.source_none" : "basket_wizard.source_file",
  );
}
