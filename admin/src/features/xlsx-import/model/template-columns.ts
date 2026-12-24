import type { ImportKind } from "./import-view";

export type ImportType = ImportKind["type"];

/**
 * Колонка файла для подсказки «Какой файл нужен». `header` — заголовок в xlsx, как его узнаёт
 * проверка файла на сервере (колонки парсера: sku-import.columns, basket-import.columns,
 * history-import.constants, competitors-import.columns); он одинаков во всех языках интерфейса. `hint` — ключ i18n пояснения.
 */
interface TemplateColumnSpec {
  readonly id: string;
  readonly header: string;
  readonly required: boolean;
  readonly hint: string;
}

/** Подзаголовок блока конкурента в файле прошлой волны: под названием сети — «Розн цена». */
export const COMPETITOR_PRICE_HEADER = "Розн цена";

/**
 * Значения в пояснениях колонок — из формата файла, а не языка интерфейса: заголовок объёма
 * с периодом (как в выгрузке upd.xlsx) и русские единицы фасовки, которые тоже узнаются.
 */
export const GUIDE_HINT_PARAMS = {
  sales_header: "Объём продаж 12.09 - 22.09",
  ru_units: "г, кг, мл, л, шт",
} as const;

export const TEMPLATE_COLUMNS = {
  sku: [
    { id: "km_number", header: "КМ", required: false, hint: "xlsx_import.guide_sku_km_number" },
    { id: "code", header: "Сап код", required: true, hint: "xlsx_import.guide_sku_code" },
    { id: "name", header: "Наименование SKU", required: true, hint: "xlsx_import.guide_sku_name" },
    { id: "brand", header: "Бренд", required: false, hint: "xlsx_import.guide_sku_brand" },
    {
      id: "category_name",
      header: "Категория товара (группа товаров)",
      required: false,
      hint: "xlsx_import.guide_sku_category_name",
    },
    { id: "spec", header: "Спецификация", required: false, hint: "xlsx_import.guide_sku_spec" },
    { id: "ean", header: "Штрихкод EAN", required: false, hint: "xlsx_import.guide_sku_ean" },
  ],
  basket: [
    {
      id: "sap_code",
      header: "Сап код",
      required: true,
      hint: "xlsx_import.guide_basket_sap_code",
    },
    {
      id: "name",
      header: "Наименование SKU",
      required: false,
      hint: "xlsx_import.guide_basket_name",
    },
    {
      id: "our_price",
      header: "Розн цена Korzinka",
      required: true,
      hint: "xlsx_import.guide_basket_our_price",
    },
    {
      id: "our_regular_price",
      header: "Цена без промо Korzinka",
      required: false,
      hint: "xlsx_import.guide_basket_our_regular_price",
    },
    {
      id: "our_promo_until",
      header: "Период действия промо (вкл-но)",
      required: false,
      hint: "xlsx_import.guide_basket_our_promo_until",
    },
    {
      id: "sales_volume",
      header: "Объём продаж (посл 10дн)",
      required: true,
      hint: "xlsx_import.guide_basket_sales_volume",
    },
    {
      id: "purchase_price",
      header: "Закупочная цена",
      required: false,
      hint: "xlsx_import.guide_basket_purchase_price",
    },
  ],
  history: [
    {
      id: "sap_code",
      header: "Сап код",
      required: true,
      hint: "xlsx_import.guide_history_sap_code",
    },
    {
      id: "name",
      header: "Наименование SKU",
      required: false,
      hint: "xlsx_import.guide_history_name",
    },
    {
      id: "our_price",
      header: "Розн цена Korzinka",
      required: true,
      hint: "xlsx_import.guide_history_our_price",
    },
    {
      id: "sales_volume",
      header: "Объём продаж (посл 10дн)",
      required: true,
      hint: "xlsx_import.guide_history_sales_volume",
    },
  ],
  competitor: [
    { id: "competitor", header: "Конкурент", required: true, hint: "competitors.guide_competitor" },
    { id: "kind", header: "Вид", required: true, hint: "competitors.guide_kind" },
    { id: "city", header: "Город", required: true, hint: "competitors.guide_city" },
    { id: "store", header: "Маркет", required: true, hint: "competitors.guide_store" },
    { id: "address", header: "Адрес", required: false, hint: "competitors.guide_address" },
    {
      id: "our_store_code",
      header: "Наш магазин",
      required: false,
      hint: "competitors.guide_our_store",
    },
  ],
} as const satisfies Readonly<Record<ImportType, readonly TemplateColumnSpec[]>>;

export type TemplateColumn = (typeof TEMPLATE_COLUMNS)[ImportType][number];

/** Колонки файла вида загрузки в порядке шаблона. */
export function templateColumns(type: ImportType): readonly TemplateColumn[] {
  return TEMPLATE_COLUMNS[type];
}
