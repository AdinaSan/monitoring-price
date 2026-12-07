import type { PaginationMeta } from "../types";

export const DEFAULT_PAGE_SIZE = 20;
export const MOCK_NOW_ISO = "2026-12-06T09:00:00.000Z";

/** Страница списка в формате API (`items` + `meta`). */
export function paginate<T>(
  items: readonly T[],
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
): { items: T[]; meta: PaginationMeta } {
  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    meta: {
      page,
      page_size: pageSize,
      total: items.length,
      total_pages: Math.ceil(items.length / pageSize),
    },
  };
}

/** Фильтр архива: `active` (по умолчанию) — без архивных, `archived` — только архивные, `all` — все. */
export function matchesArchive(
  archivedAt: string | null,
  filter: "active" | "archived" | "all" | undefined,
): boolean {
  if (filter === "all") return true;
  return filter === "archived" ? archivedAt !== null : archivedAt === null;
}

/** Поиск без учёта регистра по любому из полей. */
export function matchesText(q: string | undefined, ...fields: readonly (string | null)[]): boolean {
  const needle = q?.trim().toLowerCase();
  if (!needle) return true;
  return fields.some((field) => field?.toLowerCase().includes(needle));
}

/** Детерминированный id сидов: `0194a1b2-0000-7000-8000-<kind><n>`. */
export function seedId(kind: number, n: number): string {
  return `0194a1b2-0000-7000-8000-${String(kind).padStart(4, "0")}${String(n).padStart(8, "0")}`;
}
