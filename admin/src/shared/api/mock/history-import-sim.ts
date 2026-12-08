import type {
  HistoryCompetitor,
  HistoryUnknownCompetitor,
  ImportColumns,
  ImportIssue,
} from "../types";
import type { IndexItemSeed, MockHistoryRow } from "./indexes-state";
import { unitHash } from "./indexes-rows";

/** Колонки файла прошлой волны (формат upd.xlsx). */
export const HISTORY_COLUMNS: ImportColumns = {
  mapped: [
    { key: "sap_code", letter: "A", header: "Сап код" },
    { key: "name", letter: "B", header: "Наименование SKU" },
    { key: "our_price", letter: "C", header: "Розн цена Korzinka" },
    { key: "sales_volume", letter: "D", header: "Объём продаж 21.10 - 31.10" },
  ],
  ignored: [
    { letter: "Z", header: "PI" },
    { letter: "AA", header: "Медиана" },
  ],
  missing: [],
};

const FIRST_DATA_ROW = 3;
const ROWS = 16;
const FIRST_PRICE_COLUMN = 5;
const COLUMN_STEP = 2;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const FOUND_SHARE = 0.8;
const PRICE_SPREAD = 0.18;
const PRICE_BASE = 0.94;
const ROUND_TO = 10;
const SKIPPED_CODES = ["101099999-00001", "101099999-00002"];
const UNKNOWN_COMPETITOR: HistoryUnknownCompetitor = { name: "Lavka Express", letter: "Q" };

const letterOf = (index: number) => ALPHABET[index % ALPHABET.length] ?? "Z";

function issue(
  code: ImportIssue["code"],
  severity: ImportIssue["severity"],
  cell: string | null,
  column: string | null,
  header: string | null,
  params: ImportIssue["params"],
): ImportIssue {
  return { code, severity, cell, column, header, params };
}

/** Блоки конкурентов файла: сети корзины по порядку колонок «Розн цена». */
export function historyCompetitors(
  chains: readonly { id: string; name: string }[],
): HistoryCompetitor[] {
  return chains.map((chain, index) => ({
    chain_id: chain.id,
    name: chain.name,
    letter: letterOf(FIRST_PRICE_COLUMN + index * COLUMN_STEP),
  }));
}

export function historyFileIssues(): {
  unknown: HistoryUnknownCompetitor[];
  issues: ImportIssue[];
} {
  return {
    unknown: [UNKNOWN_COMPETITOR],
    issues: [
      issue("competitor_not_found", "warning", `${UNKNOWN_COMPETITOR.letter}1`, null, null, {
        name: UNKNOWN_COMPETITOR.name,
        letter: UNKNOWN_COMPETITOR.letter,
      }),
    ],
  };
}

/** Строки файла: SKU корзины с ценами конкурентов, два SKU вне справочника; с «error» в имени — две строки без цены Korzinka. */
export function simulateHistoryRows(
  items: readonly IndexItemSeed[],
  competitors: readonly HistoryCompetitor[],
  withErrors: boolean,
  seed: string,
): MockHistoryRow[] {
  const rows: MockHistoryRow[] = items.slice(0, ROWS).map((item, index) => {
    const rowNumber = FIRST_DATA_ROW + index;
    const broken = withErrors && index % 7 === 3;
    const prices = competitors.map((competitor) => {
      const h = (salt: string) => unitHash(`${seed}|${item.sku.id}|${competitor.chain_id}|${salt}`);
      if (h("found") >= FOUND_SHARE) return { chain_id: competitor.chain_id, price: null };
      const factor = PRICE_BASE + h("price") * PRICE_SPREAD;
      return {
        chain_id: competitor.chain_id,
        price: Math.round((item.ourPrice * factor) / ROUND_TO) * ROUND_TO,
      };
    });
    return {
      rowNumber,
      key: item.sku.code,
      status: broken ? "error" : "ok",
      issues: broken
        ? [
            issue(
              "value_required",
              "error",
              `C${String(rowNumber)}`,
              "our_price",
              "Розн цена Korzinka",
              {},
            ),
          ]
        : [],
      skuId: item.sku.id,
      ourPrice: broken ? null : item.ourPrice,
      volume: item.volume,
      prices,
    };
  });
  const skipped = SKIPPED_CODES.map((code, index): MockHistoryRow => {
    const rowNumber = FIRST_DATA_ROW + rows.length + index;
    return {
      rowNumber,
      key: code,
      status: "warning",
      issues: [
        issue("sku_skipped", "warning", `A${String(rowNumber)}`, "sap_code", "Сап код", { code }),
      ],
      skuId: null,
      ourPrice: null,
      volume: null,
      prices: [],
    };
  });
  return [...rows, ...skipped];
}
