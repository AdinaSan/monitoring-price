import { ChainKind } from '../../../common/enums';
import type { XlsxRow } from '../../../common/xlsx/xlsx.types';
import { BASKET_COLUMN_HELP } from '../../basket-versions/import/basket-import-template';
import { BasketImportColumn as C } from '../../basket-versions/import/basket-import.columns';
import type { ColumnHelp } from '../../imports/template/import-template';
import { COMPETITOR_PRICE_HEADER } from '../history-import.constants';

/** Лист данных и справочник сетей шаблона прошлой волны. */
export const HISTORY_TEMPLATE_SHEETS = {
  data: 'Прошлая волна',
  chains: 'Сети',
} as const;

export const HISTORY_TEMPLATE_FILE_NAME = 'history-wave-template.xlsx';

/** Колонка-заготовка блока конкурента, если в справочнике нет действующих сетей. */
export const CHAIN_PLACEHOLDER = 'Название сети';
/** Сети примера, если в справочнике их меньше двух (как в эталоне upd.xlsx). */
export const EXAMPLE_CHAIN_FALLBACK: readonly string[] = ['Havas', 'Baraka'];
export const EXAMPLE_CHAINS_COUNT = 2;
/** Строк заголовка на листе: названия колонок и «Розн цена» под сетями. */
export const HISTORY_HEADER_ROWS = 2;

export const OUR_COLUMN_WIDTHS = [18, 44, 20, 26];
export const CHAIN_COLUMN_WIDTH = 16;
export const CHAINS_SHEET_HEADER: XlsxRow = ['Название сети', 'Тип'];
export const CHAINS_SHEET_WIDTHS = [36, 12];
export const CHAIN_KIND_LABEL: Readonly<Record<ChainKind, string>> = {
  [ChainKind.Chain]: 'сеть',
  [ChainKind.Bazaar]: 'базар',
};

/** Колонки Korzinka на листе прошлой волны: правила разбора — HISTORY_PRICE_RULE, HISTORY_SALES_RULE. */
export const HISTORY_COLUMN_HELP: Readonly<Record<C, ColumnHelp>> = {
  ...BASKET_COLUMN_HELP,
  [C.SapCode]: {
    format: 'Текст или число.',
    example: '101010102-00005',
    description:
      'Код SAP товара. Один код — одна строка. SKU нет в справочнике — предупреждение, строка пропускается.',
  },
  [C.OurPrice]: {
    format: 'Число больше 0, сум, до 2 знаков после запятой.',
    example: '4790',
    description: 'Розничная цена Korzinka в ту волну.',
  },
  [C.SalesVolume]: {
    format:
      'Число не меньше 0: штуки или кг (весовой товар — до 3 знаков после запятой).',
    example: '70452 или 4499,482',
    description:
      'Объём продаж — вес SKU в PI прошлой волны. 0 — SKU не влияет на PI (предупреждение).',
  },
};

/** Строка таблицы колонок о блоке конкурента. */
export const COMPETITOR_HELP_ROW: XlsxRow = [
  'Название сети (блок конкурента)',
  'хотя бы одна',
  `Название сети из справочника (лист «${HISTORY_TEMPLATE_SHEETS.chains}»), без учёта регистра; строкой ниже — «${COMPETITOR_PRICE_HEADER}»`,
  'Число больше 0, сум, до 2 знаков. 0, пусто, текст, ошибка формулы — товар не найден. Меньше 0 — ошибка.',
  '4900',
  'Цена конкурента в ту волну — уже итоговая: аналог пересчитан на нашу фасовку, промо и базар учтены отделом.',
];

/** Пояснения шаблона прошлой волны после таблицы колонок. */
export const HISTORY_NOTES: readonly string[] = [
  `Лист повторяет выгрузку мониторинга upd.xlsx: в строке заголовка — колонки Korzinka и названия сетей, под каждой сетью строкой ниже — «${COMPETITOR_PRICE_HEADER}». Данные — со следующей строки.`,
  `Блок конкурента узнаётся только по «${COMPETITOR_PRICE_HEADER}» под названием сети. Колонки без неё (оборот, PI, медиана, «Цена без акции») не загружаются.`,
  'Сеть, которой нет в справочнике, — предупреждение: её цены не загрузятся. Нет ни одной узнанной сети — файл не принимается.',
  'Удалите колонки сетей, которых не было в этой волне: пустая колонка сети загрузится как «товар не найден» во всех строках.',
  'SKU, которого нет в справочнике, — предупреждение, строка пропускается. Категория и КМ берутся из справочника SKU.',
  'Корзина, регион и дата старта волны выбираются в форме загрузки. Если на этой неделе у корзины уже есть прошлая или собранная волна, файл не загрузится.',
];

/** Строки примера: найденная цена, «Товар отсутствует» и пустая ячейка — не найден. */
export const HISTORY_EXAMPLE_ROWS: readonly XlsxRow[] = [
  [
    '101010102-00005',
    'Hydrolife_Вода Eco без газа 1,5л',
    4_790,
    70_452,
    4_900,
    'Товар отсутствует',
  ],
  [
    '101099999-00042',
    'Сыр Pure Milky костромской 45% вес',
    89_990,
    4_499.482,
    92_500.5,
    87_900,
  ],
  [
    '102030405-00017',
    'Чай Ahmad Tea чёрный 100 пак.',
    39_990,
    1_204,
    null,
    41_200,
  ],
];

/** Две строки заголовка: колонки Korzinka и сети, под сетями — «Розн цена». */
export function historyHeaderRows(
  ourHeaders: readonly string[],
  chainNames: readonly string[],
): XlsxRow[] {
  return [
    [...ourHeaders, ...chainNames],
    [
      ...ourHeaders.map(() => null),
      ...chainNames.map(() => COMPETITOR_PRICE_HEADER),
    ],
  ];
}
