import { Injectable } from '@nestjs/common';
import { ArchiveFilter } from '../../common/dto/archive-filter.dto';
import { PackUnit } from '../../common/enums';
import {
  BYTES_PER_MEBIBYTE,
  XLSX_LIMITS,
} from '../../common/xlsx/xlsx.constants';
import { XlsxWriter } from '../../common/xlsx/xlsx.ports';
import {
  REQUIRED_MARK,
  templateHeader,
} from '../imports/template/import-template';
import type { XlsxRow } from '../../common/xlsx/xlsx.types';
import { CategoriesRepository } from '../categories/categories.repository';
import {
  SKU_IMPORT_COLUMNS,
  SKU_TEMPLATE_COLUMN_WIDTHS,
} from './sku-import.columns';

/** Листы шаблона. */
export const SKU_TEMPLATE_SHEETS = {
  data: 'SKU',
  example: 'Пример',
  categories: 'Справочник категорий',
  help: 'Инструкция',
} as const;

/** Категорий на листе-справочнике (весь справочник — до сотен записей). */
const TEMPLATE_CATEGORIES_LIMIT = 10_000;
const CATEGORY_COLUMN_WIDTHS = [18, 48, 12];
const HELP_COLUMN_WIDTHS = [110];

const EXAMPLE_ROWS: readonly XlsxRow[] = [
  [
    '101010102-00005',
    'Hydrolife_Вода Eco без газа 1,5л',
    '101010102',
    null,
    'Hydrolife',
    1.5,
    PackUnit.Liter,
    null,
    '4006381333931',
    1,
  ],
  [
    '101099999-00042',
    'Сыр Pure Milky костромской 45% вес',
    null,
    'Молочная продукция',
    'Pure Milky',
    1,
    PackUnit.Kilogram,
    'Весовой, не в нарезке; брать цену за 1 кг',
    null,
    3,
  ],
];

const HELP_LINES: readonly string[] = [
  'Заполните лист «SKU»: одна строка — один товар. Первая строка — заголовок, не меняйте названия колонок.',
  `Колонки со «${REQUIRED_MARK}» в заголовке обязательны: «Код SAP» и «Наименование». Остальные можно оставить пустыми — у существующего SKU пустое поле не меняется.`,
  'Код SAP — латиница, цифры, . _ / - ; коды M-… (ручные SKU) загрузкой не меняются. Один код — одна строка.',
  'Категория: «Код категории SAP» из листа «Справочник категорий» или «Категория» названием, как в выгрузке. Если указаны оба, главнее код. Категории с новым названием нет в справочнике — она создастся при применении загрузки (в отчёте будет предупреждение).',
  'Фасовка: количество и единица вместе (1,5 и l; 900 и g). Единицы: g, kg, ml, l, pcs (или г, кг, мл, л, шт). Весовой товар — 1 kg. Если колонки фасовки пусты, она берётся из наименования («1,5л», «900г», «вес»); где не распознана — предупреждение в отчёте.',
  '«Что искать» — подсказка оператору. «Товар к товару» из выгрузки подсказкой не считается и не записывается: точный товар система ищет и так.',
  'Штрихкод — EAN-8 или EAN-13 с верной контрольной цифрой. КМ — номер категорийного менеджера.',
  `Формат — только .xlsx, до ${XLSX_LIMITS.MAX_FILE_BYTES / BYTES_PER_MEBIBYTE} МБ и ${XLSX_LIMITS.MAX_DATA_ROWS} строк. Файл с ошибками не применяется: исправьте строки из отчёта и загрузите снова.`,
];

/** Шаблон загрузки справочника SKU (BE-2.04): лист данных, пример, справочник категорий, инструкция. */
@Injectable()
export class SkuImportTemplateService {
  constructor(
    private readonly writer: XlsxWriter,
    private readonly categories: CategoriesRepository,
  ) {}

  async build(): Promise<Buffer> {
    const headers = SKU_IMPORT_COLUMNS.map(templateHeader);
    const { rows: categories } = await this.categories.list({
      archive: ArchiveFilter.Active,
      limit: TEMPLATE_CATEGORIES_LIMIT,
      offset: 0,
    });
    return this.writer.write([
      {
        name: SKU_TEMPLATE_SHEETS.data,
        rows: [headers],
        headerRows: 1,
        columnWidths: SKU_TEMPLATE_COLUMN_WIDTHS,
      },
      {
        name: SKU_TEMPLATE_SHEETS.example,
        rows: [headers, ...EXAMPLE_ROWS],
        headerRows: 1,
        columnWidths: SKU_TEMPLATE_COLUMN_WIDTHS,
      },
      {
        name: SKU_TEMPLATE_SHEETS.categories,
        rows: [
          ['Код категории SAP', 'Название', 'Группа PI'],
          ...categories.map((category) => [
            category.sapCode,
            category.nameRu,
            category.productGroup,
          ]),
        ],
        headerRows: 1,
        columnWidths: CATEGORY_COLUMN_WIDTHS,
      },
      {
        name: SKU_TEMPLATE_SHEETS.help,
        rows: HELP_LINES.map((line) => [line]),
        columnWidths: HELP_COLUMN_WIDTHS,
      },
    ]);
  }
}
