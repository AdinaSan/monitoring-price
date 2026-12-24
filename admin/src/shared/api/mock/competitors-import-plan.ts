import type { ChainKind, ImportColumns, ImportIssue, ImportRowAction } from "../types";
import type { LocationState } from "./locations-state";

export const COMPETITOR_COLUMNS: ImportColumns = {
  mapped: [
    { key: "competitor", letter: "A", header: "Конкурент" },
    { key: "kind", letter: "B", header: "Вид" },
    { key: "city", letter: "C", header: "Город" },
    { key: "store", letter: "D", header: "Маркет" },
    { key: "address", letter: "E", header: "Адрес" },
    { key: "our_store_code", letter: "F", header: "Наш магазин" },
  ],
  ignored: [],
  missing: [],
};

interface SampleRow {
  competitor: string;
  kind: ChainKind;
  city: string;
  store: string;
  address: string | null;
  ourStoreCode: string | null;
}

export interface PlannedCompetitorRow {
  rowNumber: number;
  sample: SampleRow;
  cityId: string | null;
  action: ImportRowAction;
  status: "ok" | "error";
  issues: ImportIssue[];
}

const FIRST_DATA_ROW = 2;

/** «Содержимое файла» мока: новая сеть с маркетами в двух городах и маркеты, которые уже есть. */
const FILE_ROWS: readonly SampleRow[] = [
  row("Makro", "chain", "Ташкент", "Makro Чиланзар", "ул. Катартал, 28"),
  row("Makro", "chain", "Ташкент", "Makro Юнусабад", "Юнусабад, 4-й квартал"),
  row("Makro", "chain", "Фергана", "Makro Фергана", "ул. Мустакиллик, 71"),
  row("Сеть А", "chain", "Ташкент", "Сеть А · Чиланзар", "ул. Бунёдкор, 12"),
  row("Базар Чорсу", "bazaar", "Ташкент", "Базар Чорсу", null, "K097"),
];
/** Добавляются, если в имени файла есть «error». */
const BROKEN_ROWS: readonly SampleRow[] = [
  row("Makro", "chain", "Атлантида", "Makro Атлантида", null),
  row("Базар Чорсу", "chain", "Ташкент", "Чорсу, новый ряд", null),
  row("Сиаб базар", "bazaar", "Самарканд", "Сиаб, ряд 2", null, "K999"),
];

function row(
  competitor: string,
  kind: ChainKind,
  city: string,
  store: string,
  address: string | null,
  ourStoreCode: string | null = null,
): SampleRow {
  return { competitor, kind, city, store, address, ourStoreCode };
}

/** Сверяет строки «файла» со справочниками: что создастся, что уже есть, где ошибка. */
export function planCompetitorFile(
  state: LocationState,
  withErrors: boolean,
): PlannedCompetitorRow[] {
  return [...FILE_ROWS, ...(withErrors ? BROKEN_ROWS : [])].map((sample, index) => {
    const rowNumber = index + FIRST_DATA_ROW;
    const chain = state.chains.find((item) => item.name === sample.competitor);
    const city = state.cities.find((item) => item.nameRu === sample.city);
    const issues: ImportIssue[] = [];
    const report = (
      code: ImportIssue["code"],
      columnKey: string,
      params: ImportIssue["params"],
    ) => {
      const column = COMPETITOR_COLUMNS.mapped.find((item) => item.key === columnKey);
      issues.push({
        severity: "error",
        code,
        column: columnKey,
        header: column?.header ?? null,
        cell: column ? `${column.letter}${rowNumber}` : null,
        params,
      });
    };
    if (chain && chain.kind !== sample.kind) {
      report("competitor_kind_mismatch", "kind", {
        name: chain.name,
        expected: chain.kind === "bazaar" ? "Базар" : "Сеть",
      });
    }
    if (!city) report("city_not_found", "city", { name: sample.city });
    if (sample.ourStoreCode && !state.ourStores.some((our) => our.code === sample.ourStoreCode)) {
      report("our_store_not_found", "our_store_code", { code: sample.ourStoreCode });
    }
    const exists = state.stores.some(
      (store) =>
        store.chainId === chain?.id && store.cityId === city?.id && store.name === sample.store,
    );
    const invalid = issues.length > 0;
    return {
      rowNumber,
      sample,
      cityId: city?.id ?? null,
      action: invalid ? "invalid" : exists ? "unchanged" : "create",
      status: invalid ? "error" : "ok",
      issues,
    };
  });
}
