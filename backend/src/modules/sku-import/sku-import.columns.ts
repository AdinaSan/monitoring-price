import { PackUnit } from '../../common/enums';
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
}

const C = SkuImportColumn;

/** Порядок — как в шаблоне. Обязательны код SAP и наименование. */
export const SKU_IMPORT_COLUMNS: readonly ImportColumn<SkuImportColumn>[] = [
  {
    key: C.Code,
    header: 'Код SAP',
    aliases: ['Сап код', 'SAP код', 'SAP', 'Код', 'SAP code'],
    required: true,
  },
  {
    key: C.Name,
    header: 'Наименование',
    aliases: ['Наименование SKU', 'Название', 'Name'],
    required: true,
  },
  {
    key: C.CategorySapCode,
    header: 'Код категории SAP',
    aliases: ['Код категории', 'Category SAP code'],
    required: false,
  },
  {
    // В выгрузке и эталоне категория записана названием («Прохладительные напитки и снеки»).
    key: C.CategoryName,
    header: 'Категория',
    aliases: [
      'Категория товара (группа товаров)',
      'Категория товара',
      'Группа товаров',
      'Category',
    ],
    required: false,
  },
  { key: C.Brand, header: 'Бренд', aliases: ['Brand'], required: false },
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
    key: C.Spec,
    header: 'Что искать (спецификация)',
    aliases: ['Спецификация', 'Что искать', 'Spec'],
    required: false,
  },
  {
    key: C.Ean,
    header: 'Штрихкод EAN',
    aliases: ['Штрихкод', 'EAN', 'Barcode'],
    required: false,
  },
  {
    key: C.KmNumber,
    header: 'КМ',
    aliases: ['Номер КМ', 'KM'],
    required: false,
  },
];

/** Ширина колонок шаблона, символов. */
export const SKU_TEMPLATE_COLUMN_WIDTHS = [
  18, 48, 18, 32, 18, 12, 12, 40, 16, 6,
];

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
