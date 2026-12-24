import type { BasketIndexItem, BasketIndexes } from "@/shared/api";

export interface MatrixColumn {
  basketId: string;
  /** Все волны корзины в неделе загружены из Excel. */
  imported: boolean;
}

export interface MatrixRow {
  chainId: string | null;
  cells: MatrixCell[];
}

/**
 * Ячейка «сеть × корзина»: PI; `awaiting` — сеть в корзине есть, но ни один её маркет не утверждён,
 * PI ещё не посчитан; `absent` — сети нет в корзине («—»).
 */
export type MatrixCell =
  { kind: "value"; item: BasketIndexItem } | { kind: "awaiting" } | { kind: "absent" };

/** Что нужно таблице из ответа `GET /admin/indexes/baskets`. */
export interface MatrixData {
  waves: readonly Pick<BasketIndexes["waves"][number], "basket_id" | "source">[];
  items: readonly BasketIndexItem[];
  awaiting_approval: BasketIndexes["awaiting_approval"];
}

const pairKey = (basketId: string, chainId: string | null) => `${basketId}:${chainId ?? ""}`;

/** Таблица «конкурент × корзина»: колонки — корзины недели, строки — сети по алфавиту названия. */
export function indexMatrix(
  data: MatrixData,
  chainName: (id: string | null) => string,
): { columns: MatrixColumn[]; rows: MatrixRow[] } {
  const basketIds = [...new Set(data.waves.map((wave) => wave.basket_id))];
  const columns = basketIds.map((basketId) => ({
    basketId,
    imported: data.waves
      .filter((wave) => wave.basket_id === basketId)
      .every((wave) => wave.source === "imported"),
  }));
  const values = new Map(data.items.map((item) => [pairKey(item.basket_id, item.chain_id), item]));
  const awaiting = new Set(
    data.awaiting_approval.map((pair) => pairKey(pair.basket_id, pair.chain_id)),
  );
  const cellOf = (basketId: string, chainId: string | null): MatrixCell => {
    const key = pairKey(basketId, chainId);
    const item = values.get(key);
    if (item) return { kind: "value", item };
    return { kind: awaiting.has(key) ? "awaiting" : "absent" };
  };
  const chainIds = [
    ...new Set([...data.items, ...data.awaiting_approval].map((item) => item.chain_id)),
  ].sort((a, b) => chainName(a).localeCompare(chainName(b)));
  const rows = chainIds.map((chainId) => ({
    chainId,
    cells: basketIds.map((basketId) => cellOf(basketId, chainId)),
  }));
  return { columns, rows };
}
