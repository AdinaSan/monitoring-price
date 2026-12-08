import type { WidgetCategory, WidgetSize, WidgetType } from "@/shared/api";

/** Вид мини-превью карточки каталога (макет Widgets: линия, столбцы, полосы, сетка). */
export type PreviewKind = "line" | "bars" | "hbars" | "grid";

export interface WidgetMeta {
  preview: PreviewKind;
}

/**
 * Реестр типов виджетов: вид мини-превью в каталоге. Рисует данные `WidgetView` (по `data.type`),
 * настройки — поля фильтров из каталога. Новый тип без записи здесь не соберётся.
 */
export const WIDGET_REGISTRY: Readonly<Record<WidgetType, WidgetMeta>> = {
  sku_price_history: { preview: "line" },
  sku_chain_prices: { preview: "hbars" },
  top_risers: { preview: "hbars" },
  basket_cost: { preview: "line" },
  category_prices: { preview: "hbars" },
  promo_share: { preview: "bars" },
  competitor_promos: { preview: "grid" },
  region_comparison: { preview: "hbars" },
  wave_coverage: { preview: "bars" },
  operator_rating: { preview: "hbars" },
  operator_visits: { preview: "hbars" },
  input_quality: { preview: "bars" },
};

/** Разделы каталога в порядке сегментов; `all` — все виджеты. */
export const CATALOG_FILTERS = [
  "all",
  "prices",
  "categories",
  "geo",
  "collection",
  "operators",
] as const satisfies readonly (WidgetCategory | "all")[];
export type CatalogFilter = (typeof CATALOG_FILTERS)[number];

/** Колонки сетки 12 с `lg`: узкий — треть, половина, во всю ширину. Ниже `lg` все во всю ширину. */
export const SIZE_SPAN_CLASS: Readonly<Record<WidgetSize, string>> = {
  narrow: "lg:col-span-4",
  half: "lg:col-span-6",
  full: "lg:col-span-12",
};
