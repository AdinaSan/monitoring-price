import type { AdminApi } from "../admin-api";
import type { BasketRegionStore, RegionPricesResult } from "../types";
import { basketArchivedError } from "./basket-errors";
import type { BasketsState, MockBasket, MockVersion } from "./baskets-state";
import { requireSuper, requireUser, type MockContext } from "./context";
import { notFoundError } from "./errors";
import { assertFile } from "./import-file-guard";
import { visibleRegionIds } from "./locations-scope";
import { findCity, type LocationState } from "./locations-state";
import { locationArchivedError, pairRegionMismatchError } from "./settings-errors";
import { validationError } from "./staff-validation";

type RegionStoreHandlers = Pick<
  AdminApi,
  | "listBasketRegionStores"
  | "setBasketRegionStore"
  | "removeBasketRegionStore"
  | "importRegionPrices"
>;

/** Имя файла с «error» — ошибка в ячейке (422), с «skip» — SKU, которых нет в версии. */
const ERROR_MARK = "error";
const SKIP_MARK = "skip";
const ERROR_ROW = 3;
const SKIPPED_ROWS: readonly { row: number; code: string }[] = [
  { row: 41, code: "101010102-00099" },
  { row: 57, code: "101010102-00123" },
];

/** Колонки файла региона: распознанные и пропущенные (как в `columns` ответа бэкенда). */
const IMPORT_COLUMNS: RegionPricesResult["columns"] = {
  mapped: [
    { key: "sap_code", letter: "A", header: "Сап код" },
    { key: "our_price", letter: "C", header: "Розн цена Korzinka" },
    { key: "our_regular_price", letter: "D", header: "Цена без промо Korzinka" },
  ],
  ignored: [{ letter: "B", header: "Наименование SKU" }],
  missing: [],
};

/** Опорные магазины Korzinka корзины по регионам и загрузка цен региона файлом (`/admin/baskets/{id}/region-stores…`). */
export function createRegionStoreHandlers(
  ctx: MockContext,
  state: BasketsState,
  locations: LocationState,
): RegionStoreHandlers {
  const findBasket = (id: string): MockBasket => {
    const found = state.baskets.find((item) => item.id === id);
    if (!found) throw notFoundError();
    return found;
  };
  const view = (basketId: string): BasketRegionStore[] => {
    const scope = visibleRegionIds(ctx);
    return state.regionStores
      .filter((row) => row.basketId === basketId)
      .filter((row) => !scope || scope.includes(row.regionId))
      .flatMap((row) => {
        const region = locations.regions.find((item) => item.id === row.regionId);
        const our = locations.ourStores.find((item) => item.id === row.ourStoreId);
        return region && our
          ? [
              {
                region_id: region.id,
                region_name_ru: region.name_ru,
                region_name_uz: region.name_uz,
                region_name_en: region.name_en,
                our_store: { id: our.id, code: our.code, name: our.name },
              },
            ]
          : [];
      });
  };
  const findVersion = (basket: MockBasket, versionId: string): MockVersion => {
    const found = basket.versions.find((item) => item.version.id === versionId);
    if (!found) throw notFoundError();
    return found;
  };

  return {
    listBasketRegionStores: async (id) => {
      await ctx.pause();
      requireUser(ctx);
      findBasket(id);
      return view(id);
    },
    setBasketRegionStore: async (id, regionId, ourStoreId) => {
      await ctx.pause();
      requireSuper(ctx);
      const basket = findBasket(id);
      if (basket.archivedAt !== null) throw basketArchivedError();
      if (!locations.regions.some((item) => item.id === regionId)) throw notFoundError();
      const our = locations.ourStores.find((item) => item.id === ourStoreId);
      if (!our) throw notFoundError();
      if (our.archivedAt !== null) throw locationArchivedError();
      const ourRegion = findCity(locations, our.cityId)?.regionId ?? null;
      if (ourRegion !== regionId) {
        throw pairRegionMismatchError({
          our_store_id: ourStoreId,
          store_region_id: regionId,
          our_store_region_id: ourRegion,
        });
      }
      const existing = state.regionStores.find(
        (row) => row.basketId === id && row.regionId === regionId,
      );
      if (existing) existing.ourStoreId = ourStoreId;
      else state.regionStores.push({ basketId: id, regionId, ourStoreId });
      return view(id);
    },
    removeBasketRegionStore: async (id, regionId) => {
      await ctx.pause();
      requireSuper(ctx);
      findBasket(id);
      state.regionStores = state.regionStores.filter(
        (row) => !(row.basketId === id && row.regionId === regionId),
      );
      return view(id);
    },
    importRegionPrices: async (
      basketId,
      versionId,
      file,
      ourStoreId,
    ): Promise<RegionPricesResult> => {
      await ctx.pause();
      requireSuper(ctx);
      const version = findVersion(findBasket(basketId), versionId);
      const our = locations.ourStores.find((item) => item.id === ourStoreId);
      if (our?.archivedAt !== null) throw notFoundError();
      assertFile(file);
      const name = file.name.toLowerCase();
      if (name.includes(ERROR_MARK)) {
        throw validationError([
          {
            path: `rows.${ERROR_ROW}.our_price`,
            code: "invalid_number",
            message: "Price must be a number greater than zero",
          },
        ]);
      }
      const skipped = name.includes(SKIP_MARK)
        ? SKIPPED_ROWS.map((item) => ({ ...item, reason: "not_in_version" as const }))
        : [];
      return {
        our_store: { id: our.id, code: our.code },
        updated: version.items.length,
        skipped,
        columns: IMPORT_COLUMNS,
      };
    },
  };
}
