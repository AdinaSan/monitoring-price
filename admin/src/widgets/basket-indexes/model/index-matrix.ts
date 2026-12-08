import type { BasketIndexItem, BasketIndexes } from "@/shared/api";

export interface MatrixColumn {
  basketId: string;
  /** Все волны корзины в неделе загружены из Excel. */
  imported: boolean;
}

export interface MatrixRow {
  chainId: string | null;
  /** Ячейка по каждой колонке; `null` — сети нет в корзине («—»). */
  cells: (BasketIndexItem | null)[];
}

/** Таблица «конкурент × корзина»: колонки — корзины недели, строки — сети по алфавиту названия. */
export function indexMatrix(
  data: BasketIndexes,
  chainName: (id: string | null) => string,
): { columns: MatrixColumn[]; rows: MatrixRow[] } {
  const basketIds = [...new Set(data.waves.map((wave) => wave.basket_id))];
  const columns = basketIds.map((basketId) => ({
    basketId,
    imported: data.waves
      .filter((wave) => wave.basket_id === basketId)
      .every((wave) => wave.source === "imported"),
  }));
  const chainIds = [...new Set(data.items.map((item) => item.chain_id))].sort((a, b) =>
    chainName(a).localeCompare(chainName(b)),
  );
  const rows = chainIds.map((chainId) => ({
    chainId,
    cells: basketIds.map(
      (basketId) =>
        data.items.find((item) => item.chain_id === chainId && item.basket_id === basketId) ?? null,
    ),
  }));
  return { columns, rows };
}
