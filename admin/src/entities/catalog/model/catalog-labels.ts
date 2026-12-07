import type { Locale } from "@pm/i18n";
import type { TFunction } from "i18next";
import type { Category, Sku } from "@/shared/api";

/** «1 л», «400 г», «10 шт»; без фасовки — тире. */
export function formatPack(sku: Pick<Sku, "pack_qty" | "pack_unit">, t: TFunction): string {
  if (sku.pack_qty === null || sku.pack_unit === null) return "—";
  return `${sku.pack_qty} ${t(`catalog.unit_${sku.pack_unit}`)}`;
}

/** Название категории на языке интерфейса; пустой перевод — русское название. */
export function categoryName(category: Category, locale: Locale): string {
  const byLocale = { ru: category.name_ru, uz: category.name_uz, en: category.name_en }[locale];
  return byLocale && byLocale !== "" ? byLocale : category.name_ru;
}
