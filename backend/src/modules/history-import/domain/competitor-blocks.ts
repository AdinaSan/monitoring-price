import type { XlsxSheet } from '../../../common/xlsx/xlsx.types';
import { normalizeHeader } from '../../imports/columns/import-column';
import type { ImportTable } from '../../imports/columns/import-table';
import { COMPETITOR_PRICE_HEADER } from '../history-import.constants';

/** Блок конкурента на листе upd.xlsx: название сети в заголовке, «Розн цена» под ним. */
export interface CompetitorBlock {
  /** Название, как в файле. */
  readonly name: string;
  /** Буква колонки цены (`M`). */
  readonly letter: string;
}

/** Блок, сопоставленный с сетью справочника. */
export interface MatchedBlock extends CompetitorBlock {
  readonly chainId: string;
}

/**
 * Блоки конкурентов (как `tools/pilot-reconcile`): колонка вне шаблона, у которой строкой ниже
 * заголовка написано «Розн цена». Колонки оборота, PI, медианы и прочие блоки не берутся.
 */
export function competitorBlocks<K extends string>(
  table: ImportTable<K>,
  sheets: readonly XlsxSheet[],
): CompetitorBlock[] {
  const sheet = sheets.find((candidate) => candidate.name === table.sheetName);
  // headerRow считается с 1, поэтому индекс строки под заголовком — сам headerRow.
  const subHeader = sheet?.rows[table.headerRow] ?? [];
  const priceHeader = normalizeHeader(COMPETITOR_PRICE_HEADER);
  return table.ignored
    .filter((column) => {
      const below = subHeader[column.index];
      return (
        typeof below === 'string' && normalizeHeader(below) === priceHeader
      );
    })
    .map((column) => ({ name: column.header, letter: column.letter }));
}

/**
 * Сопоставление блоков с сетями по названию без учёта регистра и лишних пробелов: при одинаковых
 * названиях — первая сеть списка (активные идут раньше архивных). Повтор сети в файле — первый блок.
 */
export function matchBlocks(
  blocks: readonly CompetitorBlock[],
  chains: readonly { id: string; name: string }[],
): { matched: MatchedBlock[]; unknown: CompetitorBlock[] } {
  const byName = new Map<string, string>();
  for (const chain of chains) {
    const name = normalizeHeader(chain.name);
    if (!byName.has(name)) byName.set(name, chain.id);
  }
  const matched: MatchedBlock[] = [];
  const unknown: CompetitorBlock[] = [];
  for (const block of blocks) {
    const chainId = byName.get(normalizeHeader(block.name));
    if (chainId === undefined) unknown.push(block);
    else if (!matched.some((item) => item.chainId === chainId))
      matched.push({ ...block, chainId });
  }
  return { matched, unknown };
}
