import type { XlsxRow } from '../../../common/xlsx/xlsx.types';
import type { ColumnHelp } from '../../imports/template/import-template';
import { CompetitorImportColumn as C } from '../competitors-import.columns';

export const COMPETITORS_TEMPLATE_FILE_NAME = 'competitors-template.xlsx';

/** Свои листы шаблона; «Пример» и «Инструкция» — общие. */
export const COMPETITORS_TEMPLATE_SHEETS = {
  data: 'Конкуренты',
  cities: 'Города',
  ourStores: 'Наши магазины',
} as const;

export const COMPETITORS_COLUMN_WIDTHS = [24, 10, 20, 30, 44, 16];
export const CITIES_HEADER: XlsxRow = ['Город', 'Регион'];
export const CITIES_WIDTHS = [28, 32];
export const OUR_STORES_HEADER: XlsxRow = ['Код', 'Название', 'Регион'];
export const OUR_STORES_WIDTHS = [12, 36, 32];

export const COMPETITORS_EXAMPLE_ROWS: readonly XlsxRow[] = [
  ['Makro', 'Сеть', 'Ташкент', 'Makro Чиланзар', 'ул. Бунёдкор, 12', null],
  ['Makro', 'Сеть', 'Ташкент', 'Makro Юнусабад', null, null],
  ['Чорсу', 'Базар', 'Ташкент', 'Базар Чорсу', 'Старый город', 'K097'],
];

export const COMPETITORS_COLUMN_HELP: Readonly<Record<C, ColumnHelp>> = {
  [C.Competitor]: {
    format: 'Текст, до 120 символов.',
    example: 'Makro',
    description:
      'Сеть или базар. Нового конкурента система создаст, существующего узнает по названию без учёта регистра.',
  },
  [C.Kind]: {
    format: '«Сеть» или «Базар».',
    example: 'Сеть',
    description:
      'Вид конкурента; во всех его строках одинаковый и такой же, как в системе.',
  },
  [C.City]: {
    format: `Название на русском, узбекском или английском (лист «${COMPETITORS_TEMPLATE_SHEETS.cities}»).`,
    example: 'Ташкент',
    description:
      'Город должен быть в справочнике «Регионы и города»; по нему определяется регион.',
  },
  [C.Store]: {
    format: 'Текст, до 120 символов.',
    example: 'Makro Чиланзар',
    description:
      'Название маркета. Маркет с тем же конкурентом, городом и названием не создаётся второй раз и не меняется.',
  },
  [C.Address]: {
    format: 'Текст, до 300 символов.',
    example: 'ул. Бунёдкор, 12',
    description: 'Адрес — по нему оператор находит маркет.',
  },
  [C.OurStore]: {
    format: `Код магазина латиницей (лист «${COMPETITORS_TEMPLATE_SHEETS.ourStores}»).`,
    example: 'K097',
    description:
      'Для базара: наш магазин, с ценами которого сравниваем. Должен быть в том же регионе.',
  },
};

export const COMPETITORS_NOTES: readonly string[] = [
  'Одна строка — один маркет. У сети с несколькими маркетами повторите название конкурента в каждой строке.',
  'Первый маркет сети в регионе станет основным (туда пойдёт оператор), остальные — запасными. Поменять можно в карточке маркета.',
  'Загрузка только добавляет: маркеты, которых нет в файле, остаются как были.',
];
