import { ROW_STATUS } from "@pm/i18n";
import { canMarkActual, countDone, filterRows, type SkuFilter } from "@/entities/sku";
import type { AppRow, RowCategory } from "@/shared/api/contracts/collection";

export type ListItem =
  | { kind: "header"; key: string; categoryId: string; name: string; done: number; total: number }
  | { kind: "row"; key: string; row: AppRow }
  | { kind: "rest"; key: string; categoryId: string; count: number };

interface BuildParams {
  rows: readonly AppRow[];
  categories: readonly RowCategory[];
  filter: SkuFilter;
  query: string;
}

/** «Остальные N — актуальны» имеет смысл, пока список не сужен: иначе оператор не видит, что отмечает. */
function restIsOffered(filter: SkuFilter, query: string): boolean {
  return query.trim() === "" && (filter === "all" || filter === ROW_STATUS.NOT_MARKED);
}

/**
 * Плоский список для виртуализации: заголовок категории → её строки → «Остальные N — актуальны».
 * Счётчик заголовка считается по всем строкам категории, а не по отфильтрованным.
 */
export function buildListItems({ rows, categories, filter, query }: BuildParams): ListItem[] {
  const visible = filterRows(rows, filter, query);
  const items: ListItem[] = [];
  for (const category of categories) {
    const own = visible.filter((row) => row.category_id === category.id);
    if (own.length === 0) continue;
    const all = rows.filter((row) => row.category_id === category.id);
    items.push({
      kind: "header",
      key: `header-${category.id}`,
      categoryId: category.id,
      name: category.name,
      done: countDone(all),
      total: all.length,
    });
    for (const row of own) items.push({ kind: "row", key: row.id, row });
    const rest = all.filter(canMarkActual).length;
    if (rest > 0 && restIsOffered(filter, query)) {
      items.push({
        kind: "rest",
        key: `rest-${category.id}`,
        categoryId: category.id,
        count: rest,
      });
    }
  }
  return items;
}
