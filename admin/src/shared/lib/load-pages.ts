import type { PaginationMeta } from "@/shared/api";

/** Наибольшая страница списков API. */
export const FULL_PAGE_SIZE = 100;

/** Собирает список целиком, страница за страницей: для форм, где нужны все записи справочника. */
export async function loadPages<T>(
  loadPage: (page: number) => Promise<{ items: readonly T[]; meta: PaginationMeta }>,
): Promise<T[]> {
  const found: T[] = [];
  let pages = 1;
  for (let page = 1; page <= pages; page += 1) {
    const result = await loadPage(page);
    found.push(...result.items);
    pages = result.meta.total_pages;
  }
  return found;
}
