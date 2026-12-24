import {
  keepPreviousData,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  adminApi,
  IDS_QUERY_MAX,
  type CategoriesQuery,
  type Category,
  type CreateCategoryRequest,
  type CreateSkuRequest,
  type Sku,
  type SkusQuery,
  type UpdateCategoryRequest,
  type UpdateSkuRequest,
} from "@/shared/api";
import { chunk } from "@/shared/lib/chunk";

export const catalogKeys = {
  categories: ["catalog", "categories"] as const,
  categoryList: (query: CategoriesQuery) => ["catalog", "categories", query] as const,
  allCategories: ["catalog", "categories", "all"] as const,
  skus: ["catalog", "skus"] as const,
  sets: ["catalog", "sets"] as const,
  skuList: (query: SkusQuery) => ["catalog", "skus", query] as const,
};

/** Категории справочника с числом SKU (`GET /admin/categories`). */
export function useCategories(query: CategoriesQuery) {
  return useQuery({
    queryKey: catalogKeys.categoryList(query),
    queryFn: () => adminApi.listCategories(query),
    placeholderData: keepPreviousData,
  });
}

/** SKU с фильтрами, сортировкой и страницей (`GET /admin/skus`). */
export function useSkus(query: SkusQuery, enabled = true) {
  return useQuery({
    queryKey: catalogKeys.skuList(query),
    queryFn: () => adminApi.listSkus(query),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/** Сводка по наборам (`GET /admin/skus/sets`): SKU в наборе, без цены, без продаж. */
export function useSkuSets() {
  return useQuery({ queryKey: catalogKeys.sets, queryFn: () => adminApi.getSkuSets() });
}

/** Категории по списку id (`GET /admin/categories?ids=`), включая архивные: названия для подписей. */
export function useCategoriesByIds(ids: readonly string[]): Category[] {
  return useQueries({
    queries: chunk(ids, IDS_QUERY_MAX).map((part) => {
      const query: CategoriesQuery = {
        ids: part.join(","),
        page_size: IDS_QUERY_MAX,
        archive: "all",
      };
      return {
        queryKey: catalogKeys.categoryList(query),
        queryFn: () => adminApi.listCategories(query),
      };
    }),
    combine: (results) => results.flatMap((result) => result.data?.items ?? []),
  });
}

/** SKU по списку id (`GET /admin/skus?ids=`), включая архивные: названия для подписей. */
export function useSkusByIds(ids: readonly string[]): Sku[] {
  return useQueries({
    queries: chunk(ids, IDS_QUERY_MAX).map((part) => {
      const query: SkusQuery = { ids: part.join(","), page_size: IDS_QUERY_MAX, archive: "all" };
      return { queryKey: catalogKeys.skuList(query), queryFn: () => adminApi.listSkus(query) };
    }),
    combine: (results) => results.flatMap((result) => result.data?.items ?? []),
  });
}

/** Любое изменение категории меняет и счётчики, и подписи SKU; наборы SKU — ещё и сводку «Цен и продаж». */
function useInvalidateCatalog() {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: ["catalog"] }),
      client.invalidateQueries({ queryKey: ["sku-pricing"] }),
    ]);
}

export function useCreateSku() {
  const invalidate = useInvalidateCatalog();
  return useMutation<Sku, Error, CreateSkuRequest>({
    mutationFn: (body) => adminApi.createSku(body),
    onSuccess: invalidate,
  });
}

export function useUpdateSku() {
  const invalidate = useInvalidateCatalog();
  return useMutation<Sku, Error, { id: string; body: UpdateSkuRequest }>({
    mutationFn: ({ id, body }) => adminApi.updateSku(id, body),
    onSuccess: invalidate,
  });
}

export function useSetSkuArchived() {
  const invalidate = useInvalidateCatalog();
  return useMutation<Sku, Error, { id: string; archived: boolean }>({
    mutationFn: ({ id, archived }) =>
      archived ? adminApi.archiveSku(id) : adminApi.restoreSku(id),
    onSuccess: invalidate,
  });
}

export function useCreateCategory() {
  const invalidate = useInvalidateCatalog();
  return useMutation<Category, Error, CreateCategoryRequest>({
    mutationFn: (body) => adminApi.createCategory(body),
    onSuccess: invalidate,
  });
}

export function useUpdateCategory() {
  const invalidate = useInvalidateCatalog();
  return useMutation<Category, Error, { id: string; body: UpdateCategoryRequest }>({
    mutationFn: ({ id, body }) => adminApi.updateCategory(id, body),
    onSuccess: invalidate,
  });
}

export function useSetCategoryArchived() {
  const invalidate = useInvalidateCatalog();
  return useMutation<Category, Error, { id: string; archived: boolean }>({
    mutationFn: ({ id, archived }) =>
      archived ? adminApi.archiveCategory(id) : adminApi.restoreCategory(id),
    onSuccess: invalidate,
  });
}
