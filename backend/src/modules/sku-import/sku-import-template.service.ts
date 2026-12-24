import { Injectable } from '@nestjs/common';
import { ArchiveFilter } from '../../common/dto/archive-filter.dto';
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
  SKU_EXTRA_COLUMNS,
  SKU_SET_LABELS,
  SKU_TEMPLATE_COLUMN_WIDTHS,
  SKU_TEMPLATE_COLUMNS,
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
    1,
    '101010102-00005',
    'Hydrolife_Вода Eco без газа 1,5л',
    'Hydrolife',
    'Прохладительные напитки и снеки',
    'Товар к товару',
    'KVI, TOP',
  ],
  [
    27,
    '157000000-00042',
    'Сыр Pure Milky костромской 45% вес',
    'Pure Milky',
    'Сыры, масло и маргарин',
    'Весовой, не в нарезке; брать цену за 1 кг',
    'First Price',
  ],
];

const EXTRA_HEADERS = SKU_EXTRA_COLUMNS.map(
  (column) => `«${column.header}»`,
).join(', ');

const HELP_LINES: readonly string[] = [
  'Заполните лист «SKU»: одна строка — один товар. Первая строка — заголовок, не меняйте названия колонок.',
  `Колонки со «${REQUIRED_MARK}» в заголовке обязательны: «Сап код» и «Наименование SKU». Остальные можно оставить пустыми — у существующего товара пустое поле не меняется.`,
  '«КМ» — номер категории. Один номер — одна категория. Если категория не названа, система найдёт её по номеру.',
  '«Сап код» — латиница, цифры, . _ / - ; коды M-… (ручные товары) загрузкой не меняются. Один код — одна строка.',
  '«Наименование SKU» — как товар называется у вас в системе. Фасовку («1,5л», «900г», «вес» = 1 кг) система берёт отсюда; где не распознала — предупредит в отчёте.',
  '«Бренд» — бренд товара.',
  '«Категория товара (группа товаров)» — названием. Новой категории в справочнике ещё нет — она создастся при применении загрузки вместе с номером из «КМ» (в отчёте будет предупреждение).',
  '«Спецификация» — что с чем сравнивать. «Товар к товару» — сравниваем с точно таким же товаром. Другой текст увидит оператор как подсказку «Что искать».',
  `«Набор» — в какие регулярные корзины входит товар: ${Object.values(SKU_SET_LABELS).join(', ')}. Несколько — через запятую. Указанные наборы заменяют прежние; пустая ячейка ничего не меняет, поэтому убрать товар из всех наборов можно в его карточке. До применения отчёт покажет, сколько товаров добавится в каждый набор и сколько уйдёт.`,
  `Если есть, добавьте колонки: ${EXTRA_HEADERS}. Они необязательны. Штрихкод (EAN-8 или EAN-13) нужен сканеру в приложении оператора; фасовка — количество и единица (g, kg, ml, l, pcs или г, кг, мл, л, шт), если её нет в названии.`,
  `Формат — только .xlsx (Excel 2007 и новее), до ${XLSX_LIMITS.MAX_FILE_BYTES / BYTES_PER_MEBIBYTE} МБ и ${XLSX_LIMITS.MAX_DATA_ROWS} строк. Файл с ошибками не применяется: исправьте строки из отчёта и загрузите снова.`,
];

/** Шаблон загрузки справочника SKU (BE-2.04): лист данных, пример, справочник категорий, инструкция. */
@Injectable()
export class SkuImportTemplateService {
  constructor(
    private readonly writer: XlsxWriter,
    private readonly categories: CategoriesRepository,
  ) {}

  async build(): Promise<Buffer> {
    const headers = SKU_TEMPLATE_COLUMNS.map(templateHeader);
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
          ['КМ (номер категории)', 'Категория', 'Группа PI'],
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
