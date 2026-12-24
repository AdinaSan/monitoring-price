import type {
  Category,
  CategoriesQuery,
  CategoryPage,
  CreateCategoryRequest,
  CreateSkuRequest,
  Sku,
  SkuPage,
  SkusQuery,
  SkuSetsOverview,
  UpdateCategoryRequest,
  UpdateSkuRequest,
} from "./types";

/**
 * Справочник SKU (`Admin · Settings · Catalog`): запись — `settings.manage` (суперадмин), чтение — по региону.
 * Ошибки: 409 `CATALOG_CODE_TAKEN` / `CATEGORY_HAS_SKUS` / `CATALOG_ITEM_ARCHIVED`, 422 `VALIDATION_FAILED`.
 */
export interface CatalogApi {
  /** `GET /admin/categories`: категории с числом SKU. */
  listCategories: (query: CategoriesQuery) => Promise<CategoryPage>;
  /** `POST /admin/categories`. */
  createCategory: (body: CreateCategoryRequest) => Promise<Category>;
  /** `PATCH /admin/categories/{id}`. */
  updateCategory: (id: string, body: UpdateCategoryRequest) => Promise<Category>;
  /** `POST /admin/categories/{id}/archive`: 409 `CATEGORY_HAS_SKUS`, пока в категории есть действующие SKU. */
  archiveCategory: (id: string) => Promise<Category>;
  /** `POST /admin/categories/{id}/restore`. */
  restoreCategory: (id: string) => Promise<Category>;
  /** `GET /admin/skus`: фильтры, сортировка, пагинация. */
  listSkus: (query: SkusQuery) => Promise<SkuPage>;
  /** `GET /admin/skus/sets`: сколько SKU в каждом наборе и скольким не хватает цены или продаж. */
  getSkuSets: () => Promise<SkuSetsOverview>;
  /** `POST /admin/skus`: ручной SKU, код `M-NNNNNN` присваивает сервер. */
  createSku: (body: CreateSkuRequest) => Promise<Sku>;
  /** `PATCH /admin/skus/{id}`. */
  updateSku: (id: string, body: UpdateSkuRequest) => Promise<Sku>;
  /** `POST /admin/skus/{id}/archive`. */
  archiveSku: (id: string) => Promise<Sku>;
  /** `POST /admin/skus/{id}/restore`. */
  restoreSku: (id: string) => Promise<Sku>;
}
