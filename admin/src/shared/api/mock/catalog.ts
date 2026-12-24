import type { AdminApi } from "../admin-api";
import type { Category, Sku } from "../types";
import { assertValidSku } from "./catalog-validation";
import type { CatalogState } from "./catalog-state";
import { matchesArchive, matchesText, MOCK_NOW_ISO, paginate } from "./common";
import { requireSuper, requireUser, type MockContext } from "./context";
import { notFoundError } from "./errors";
import { matchesSet } from "./sku-pricing";
import { catalogItemArchivedError, categoryHasSkusError } from "./settings-errors";
import { validationError } from "./staff-validation";

type CatalogHandlers = Pick<
  AdminApi,
  | "listCategories"
  | "createCategory"
  | "updateCategory"
  | "archiveCategory"
  | "restoreCategory"
  | "listSkus"
  | "createSku"
  | "updateSku"
  | "archiveSku"
  | "restoreSku"
>;

const MANUAL_CODE_WIDTH = 6;

/** Справочник SKU и категории (`/admin/categories`, `/admin/skus`): фильтры, M-коды, EAN, архив. */
export function createCatalogHandlers(
  ctx: MockContext,
  { categories, skus }: CatalogState,
): CatalogHandlers {
  let manualCounter = 0;

  const findCategory = (id: string): Category => {
    const found = categories.find((item) => item.id === id);
    if (!found) throw notFoundError();
    return found;
  };
  const findSku = (id: string): Sku => {
    const found = skus.find((item) => item.id === id);
    if (!found) throw notFoundError();
    return found;
  };
  const withCount = (category: Category): Category => ({
    ...category,
    sku_count: skus.filter((s) => s.category?.id === category.id && s.archived_at === null).length,
  });
  const categoryRef = (id: string | null | undefined): Sku["category"] => {
    if (!id) return null;
    const category = findCategory(id);
    if (category.archived_at !== null) throw catalogItemArchivedError();
    return {
      id: category.id,
      sap_code: category.sap_code ?? "",
      name_ru: category.name_ru,
      product_group: category.product_group ?? "dry",
    };
  };
  const touch = <T extends { updated_at: string }>(item: T, patch: Partial<T>): T =>
    Object.assign(item, patch, { updated_at: MOCK_NOW_ISO });

  return {
    listCategories: async (query) => {
      await ctx.pause();
      requireUser(ctx);
      const found = categories
        .filter((item) => matchesArchive(item.archived_at, query.archive))
        .filter((item) => !query.product_group || item.product_group === query.product_group)
        .filter((item) => !query.ids || query.ids.split(",").includes(item.id))
        .filter((item) =>
          matchesText(query.q, item.name_ru, item.name_uz, item.name_en, item.sap_code),
        )
        .map(withCount);
      return paginate(found, query.page, query.page_size);
    },
    createCategory: async (body) => {
      await ctx.pause();
      requireSuper(ctx);
      if (body.name_ru.trim() === "") {
        throw validationError([{ path: "name_ru", code: "invalid", message: "Required" }]);
      }
      const created: Category = {
        ...body,
        id: ctx.nextId(),
        sku_count: 0,
        archived_at: null,
        created_at: MOCK_NOW_ISO,
        updated_at: MOCK_NOW_ISO,
      };
      categories.push(created);
      return created;
    },
    updateCategory: async (id, body) => {
      await ctx.pause();
      requireSuper(ctx);
      return withCount(touch(findCategory(id), body));
    },
    archiveCategory: async (id) => {
      await ctx.pause();
      requireSuper(ctx);
      const category = findCategory(id);
      const active = withCount(category).sku_count;
      if (active > 0) throw categoryHasSkusError(active);
      return withCount(touch(category, { archived_at: MOCK_NOW_ISO }));
    },
    restoreCategory: async (id) => {
      await ctx.pause();
      requireSuper(ctx);
      return withCount(touch(findCategory(id), { archived_at: null }));
    },

    listSkus: async (query) => {
      await ctx.pause();
      requireUser(ctx);
      const sort = query.sort ?? "name";
      const direction = query.order === "desc" ? -1 : 1;
      const found = skus
        .filter((item) => matchesArchive(item.archived_at, query.archive))
        .filter((item) => !query.category_id || item.category?.id === query.category_id)
        .filter(
          (item) => !query.product_group || item.category?.product_group === query.product_group,
        )
        .filter((item) => matchesSet(item, query.set))
        .filter((item) => !query.source || item.source === query.source)
        .filter((item) => !query.ids || query.ids.split(",").includes(item.id))
        .filter(
          (item) =>
            query.in_baskets === undefined ||
            (query.in_baskets === "true") === item.baskets_count > 0,
        )
        .filter(
          (item) =>
            query.has_ean === undefined || (query.has_ean === "true") === (item.ean !== null),
        )
        .filter((item) => matchesText(query.q, item.name, item.code, item.ean, item.brand))
        .sort((a, b) => direction * a[sort].localeCompare(b[sort], "ru"));
      return paginate(found, query.page, query.page_size);
    },
    createSku: async (body) => {
      await ctx.pause();
      requireSuper(ctx);
      assertValidSku(body);
      const category = categoryRef(body.category_id);
      manualCounter += 1;
      const created: Sku = {
        id: ctx.nextId(),
        code: `M-${String(manualCounter).padStart(MANUAL_CODE_WIDTH, "0")}`,
        source: "manual",
        name: body.name.trim(),
        category,
        brand: body.brand,
        pack_qty: body.pack_qty,
        pack_unit: body.pack_unit,
        spec: body.spec,
        ean: body.ean,
        km_number: body.km_number,
        sets: body.sets ?? [],
        baskets_count: 0,
        archived_at: null,
        created_at: MOCK_NOW_ISO,
        updated_at: MOCK_NOW_ISO,
      };
      skus.push(created);
      return created;
    },
    updateSku: async (id, body) => {
      await ctx.pause();
      requireSuper(ctx);
      const sku = findSku(id);
      if (sku.archived_at !== null) throw catalogItemArchivedError();
      assertValidSku(body);
      const { category_id, ...rest } = body;
      const patch: Partial<Sku> = rest;
      if (category_id !== undefined) patch.category = categoryRef(category_id);
      return touch(sku, patch);
    },
    archiveSku: async (id) => {
      await ctx.pause();
      requireSuper(ctx);
      return touch(findSku(id), { archived_at: MOCK_NOW_ISO });
    },
    restoreSku: async (id) => {
      await ctx.pause();
      requireSuper(ctx);
      return touch(findSku(id), { archived_at: null });
    },
  };
}
