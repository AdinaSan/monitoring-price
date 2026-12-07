import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminApi,
  type CategoriesQuery,
  type Category,
  type CreateCategoryRequest,
  type CreateSkuRequest,
  type Sku,
  type SkusQuery,
  type UpdateCategoryRequest,
  type UpdateSkuRequest,
} from "@/shared/api";

export const catalogKeys = {
  categories: ["catalog", "categories"] as const,
  categoryList: (query: CategoriesQuery) => ["catalog", "categories", query] as const,
  skus: ["catalog", "skus"] as const,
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

/** Любое изменение категории меняет и счётчики, и подписи SKU. */
function useInvalidateCatalog() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: ["catalog"] });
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
