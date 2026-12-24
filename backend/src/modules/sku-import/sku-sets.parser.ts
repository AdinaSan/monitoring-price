import type { SkuSet } from '../../common/enums';
import type { XlsxCell } from '../../common/xlsx/xlsx.types';
import {
  cellFail,
  cellOk,
  type CellOutcome,
} from '../imports/cells/cell-outcome';
import { readText } from '../imports/cells/cell-parsers';
import { ImportIssueCode } from '../imports/issues/import-issue-code.enum';
import { SKU_SETS, sortSkuSets } from '../skus/sku-sets';
import { SKU_SET_LABELS } from './sku-import.columns';

const SEPARATORS = /[,;]/;
const WORD_GAP = /[\s_-]+/g;

/** «First Price», «FIRST_PRICE», «first-price» → `firstprice`. */
const nameKey = (name: string) => name.toLowerCase().replace(WORD_GAP, '');

const SET_BY_NAME: ReadonlyMap<string, SkuSet> = new Map(
  SKU_SETS.map((set) => [nameKey(set), set]),
);

const ALLOWED = SKU_SETS.map((set) => SKU_SET_LABELS[set]).join(', ');

/**
 * Ячейка «Набор»: KVI, SKVI, TOP, First Price — без учёта регистра, несколько через запятую или
 * точку с запятой. Пусто (или только разделители) — `null`: наборы не меняются, как и прочие
 * необязательные колонки справочника. Неизвестное значение — ошибка ячейки.
 */
export function readSkuSets(cell: XlsxCell): CellOutcome<SkuSet[] | null> {
  const text = readText(cell);
  if (!text.ok) return text;
  const names = (text.value ?? '')
    .split(SEPARATORS)
    .map((name) => name.trim())
    .filter((name) => name.length > 0);
  if (names.length === 0) return cellOk(null);
  const unknown = names.filter((name) => !SET_BY_NAME.has(nameKey(name)));
  return unknown.length > 0
    ? cellFail(ImportIssueCode.InvalidValue, {
        value: unknown.join(', '),
        allowed: ALLOWED,
      })
    : cellOk(
        sortSkuSets(
          names.flatMap((name) => SET_BY_NAME.get(nameKey(name)) ?? []),
        ),
      );
}
