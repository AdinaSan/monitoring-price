import { useMutation, useQuery } from "@tanstack/react-query";
import { adminApi, IDS_QUERY_MAX, type Sku } from "@/shared/api";
import { chunk } from "@/shared/lib/chunk";
import { FULL_PAGE_SIZE, loadPages } from "@/shared/lib/load-pages";
import { catalogKeys } from "./use-catalog";

/** Действующие SKU по списку id, порциями. */
export async function loadSkusByIds(ids: readonly string[]): Promise<Sku[]> {
  const found: Sku[] = [];
  for (const part of chunk(ids, IDS_QUERY_MAX)) {
    const page = await adminApi.listSkus({ ids: part.join(","), page_size: IDS_QUERY_MAX });
    found.push(...page.items);
  }
  return found;
}

/** Все категории справочника: сами SKU загружаются, когда категорию раскрыли или отметили. */
export function useAllCategories() {
  return useQuery({
    queryKey: catalogKeys.allCategories,
    queryFn: () =>
      loadPages((page) => adminApi.listCategories({ page, page_size: FULL_PAGE_SIZE })),
  });
}

/** Все действующие SKU категории — чтобы отметить её целиком. */
export function useLoadCategorySkus() {
  return useMutation<Sku[], Error, string>({
    mutationFn: (categoryId) =>
      loadPages((page) =>
        adminApi.listSkus({ category_id: categoryId, page, page_size: FULL_PAGE_SIZE }),
      ),
  });
}
