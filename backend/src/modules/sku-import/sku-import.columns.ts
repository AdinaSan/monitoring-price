import { PackUnit, SkuSet } from '../../common/enums';
import type { ImportColumn } from '../imports/columns/import-column';

/** Колонки шаблона справочника SKU; ключи совпадают с полями `SkuRowInput`. */
export enum SkuImportColumn {
  Code = 'code',
  Name = 'name',
  CategorySapCode = 'category_sap_code',
  CategoryName = 'category_name',
  Brand = 'brand',
  PackQty = 'pack_qty',
  PackUnit = 'pack_unit',
  Spec = 'spec',
  Ean = 'ean',
  KmNumber = 'km_number',
  Sets = 'sets',
}

const C = SkuImportColumn;

/**
 * Колонки шаблона — те, что есть в выгрузке отдела (ответ заказчика 23.12.2026): порядок и
 * названия как в эталоне upd.xlsx; последней добавлен «Набор» (Q-61). «КМ» — номер категории: в эталоне один номер — одна категория.
 */
export const SKU_TEMPLATE_COLUMNS: readonly ImportColumn<SkuImportColumn>[] = [
  {
    key: C.KmNumber,
    header: 'КМ',
    aliases: ['Номер КМ', 'Номер категории', 'KM'],
    required: false,
  },
  {
    key: C.Code,
    header: 'Сап код',
    aliases: ['Код SAP', 'SAP код', 'SAP', 'Код', 'SAP code'],
    required: true,
  },
  {
    key: C.Name,
    header: 'Наименование SKU',
    aliases: ['Наименование', 'Название', 'Name'],
    required: true,
  },
  { key: C.Brand, header: 'Бренд', aliases: ['Brand'], required: false },
  {
    // В выгрузке и эталоне категория записана названием («Прохладительные напитки и снеки»).
    key: C.CategoryName,
    header: 'Категория товара (группа товаров)',
    aliases: ['Категория товара', 'Категория', 'Группа товаров', 'Category'],
    required: false,
  },
  {
    key: C.Spec,
    header: 'Спецификация',
    aliases: ['Что искать (спецификация)', 'Что искать', 'Spec'],
    required: false,
  },
  {
    // Q-61: по набору собирается состав регулярных корзин. Не путать с источником карточки.
    key: C.Sets,
    header: 'Набор',
    aliases: ['Наборы', 'Set', 'Sets', 'Töplam', 'Töplamlar'],
    required: false,
  },
];

/** Необязательные колонки, которых в выгрузке отдела нет: в шаблон не входят, но узнаются. */
export const SKU_EXTRA_COLUMNS: readonly ImportColumn<SkuImportColumn>[] = [
  {
    key: C.Ean,
    header: 'Штрихкод EAN',
    aliases: ['Штрихкод', 'EAN', 'Barcode'],
    required: false,
  },
  {
    key: C.PackQty,
    header: 'Фасовка, количество',
    aliases: ['Количество в упаковке', 'Pack qty'],
    required: false,
  },
  {
    key: C.PackUnit,
    header: 'Фасовка, единица',
    aliases: ['Единица фасовки', 'Ед. изм.', 'Pack unit'],
    required: false,
  },
  {
    key: C.CategorySapCode,
    header: 'Код категории SAP',
    aliases: ['Код категории', 'Category SAP code'],
    required: false,
  },
];

/** Все колонки, которые узнаёт загрузка. Обязательны код SAP и наименование. */
export const SKU_IMPORT_COLUMNS: readonly ImportColumn<SkuImportColumn>[] = [
  ...SKU_TEMPLATE_COLUMNS,
  ...SKU_EXTRA_COLUMNS,
];

/** Ширина колонок шаблона, символов. */
export const SKU_TEMPLATE_COLUMN_WIDTHS = [6, 18, 48, 18, 38, 44, 22];

/** Написания единиц фасовки в файле (нижний регистр) → единица. */
export const PACK_UNIT_ALIASES: Readonly<Record<string, PackUnit>> = {
  g: PackUnit.Gram,
  г: PackUnit.Gram,
  гр: PackUnit.Gram,
  kg: PackUnit.Kilogram,
  кг: PackUnit.Kilogram,
  ml: PackUnit.Milliliter,
  мл: PackUnit.Milliliter,
  l: PackUnit.Liter,
  л: PackUnit.Liter,
  pcs: PackUnit.Piece,
  pc: PackUnit.Piece,
  шт: PackUnit.Piece,
};

/** Что можно писать в колонке «Набор» — для отчёта и инструкции. */
export const SKU_SET_LABELS: Readonly<Record<SkuSet, string>> = {
  [SkuSet.Kvi]: 'KVI',
  [SkuSet.Skvi]: 'SKVI',
  [SkuSet.Top]: 'TOP',
  [SkuSet.FirstPrice]: 'First Price',
};
