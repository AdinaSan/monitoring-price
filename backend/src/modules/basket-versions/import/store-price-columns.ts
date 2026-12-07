import { readNumber } from '../../imports/cells/cell-parsers';
import type {
  DataRow,
  IgnoredColumn,
} from '../../imports/columns/import-table';
import {
  type ImportIssue,
  importIssue,
} from '../../imports/issues/import-issue';
import { PRICE_RULE } from './basket-row.mapper';

/** Код магазина Korzinka в заголовке: `K097`, `К 083` (кириллица допустима). */
const STORE_CODE = /[KК]\s?(\d{3})/u;
/** Признак колонки цены без акции: «Цена без промо K097», «Без РМ K097». */
const REGULAR_MARKER = 'без';
const STORE_CODE_PREFIX = 'K';

export enum StorePriceKind {
  Price = 'price',
  Regular = 'regular',
}

/** Колонка файла корзины с ценой нашего магазина (BE-2.17; ответ 2.1, Q-42). */
export interface StorePriceColumn {
  readonly ourStoreId: string;
  readonly code: string;
  readonly letter: string;
  readonly header: string;
  readonly kind: StorePriceKind;
}

/** Цена нашего магазина из строки файла. */
export interface StorePriceValue {
  our_store_id: string;
  code: string;
  price: number;
  regular_price: number | null;
}

/**
 * Колонки вне шаблона, в заголовке которых код действующего магазина Korzinka:
 * `K097`, `РЦ K097`, `Цена K097` — цена магазина; со словом «без» — цена без акции.
 */
export function detectStorePriceColumns(
  ignored: readonly IgnoredColumn[],
  ourStores: readonly { id: string; code: string }[],
): StorePriceColumn[] {
  const byCode = new Map(ourStores.map((store) => [store.code, store.id]));
  return ignored.flatMap((column) => {
    const digits = STORE_CODE.exec(column.header)?.[1];
    const code =
      digits === undefined ? undefined : `${STORE_CODE_PREFIX}${digits}`;
    const ourStoreId = code === undefined ? undefined : byCode.get(code);
    if (code === undefined || ourStoreId === undefined) return [];
    const kind = column.header.toLowerCase().includes(REGULAR_MARKER)
      ? StorePriceKind.Regular
      : StorePriceKind.Price;
    return [
      { ourStoreId, code, letter: column.letter, header: column.header, kind },
    ];
  });
}

/** Цены магазинов из строки: пустая цена — магазина в строке нет; неверное число — ошибка строки. */
export function mapStorePrices(
  row: DataRow<string>,
  columns: readonly StorePriceColumn[],
): { prices: StorePriceValue[]; issues: ImportIssue[] } {
  const issues: ImportIssue[] = [];
  const read = (column: StorePriceColumn): number | null => {
    const outcome = readNumber(
      row.extra?.get(column.letter) ?? null,
      PRICE_RULE,
    );
    if (outcome.ok) return outcome.value;
    issues.push(
      importIssue(
        outcome.code,
        {
          column: `store_price:${column.code}`,
          header: column.header,
          cell: `${column.letter}${String(row.rowNumber)}`,
        },
        outcome.params,
      ),
    );
    return null;
  };
  const prices: StorePriceValue[] = [];
  for (const column of columns.filter(
    (item) => item.kind === StorePriceKind.Price,
  )) {
    const price = read(column);
    if (price === null) continue;
    const regularColumn = columns.find(
      (item) =>
        item.kind === StorePriceKind.Regular && item.code === column.code,
    );
    prices.push({
      our_store_id: column.ourStoreId,
      code: column.code,
      price,
      regular_price: regularColumn === undefined ? null : read(regularColumn),
    });
  }
  return { prices, issues };
}
