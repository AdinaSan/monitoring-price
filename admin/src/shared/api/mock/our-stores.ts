import type { AdminApi } from "../admin-api";
import type { OurStorePrice, OurStorePriceGap } from "../types";
import { matchesArchive, matchesText, MOCK_NOW_ISO, paginate } from "./common";
import { requireSuper, requireUser, type MockContext } from "./context";
import { notFoundError } from "./errors";
import { assertRegionAllowed, cityVisible } from "./locations-scope";
import {
  findCity,
  viewOurStore,
  viewOurStoreItem,
  type LocationState,
  type OurStoreRow,
} from "./locations-state";
import {
  locationArchivedError,
  locationInUseError,
  locationNameTakenError,
} from "./settings-errors";
import { validationError } from "./staff-validation";

type OurStoreHandlers = Pick<
  AdminApi,
  | "listOurStores"
  | "getOurStore"
  | "createOurStore"
  | "updateOurStore"
  | "archiveOurStore"
  | "restoreOurStore"
  | "listOurStorePrices"
  | "listOurStorePriceGaps"
  | "upsertOurStorePrices"
  | "removeOurStorePrice"
>;

const CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]{1,15}$/;
const ARCHIVED_AT = "2026-12-06T09:00:00.000Z";

/** Наши магазины и их цены по позициям корзин (`/admin/our-stores…`). */
export function createOurStoreHandlers(ctx: MockContext, state: LocationState): OurStoreHandlers {
  const find = (id: string): OurStoreRow => {
    const found = state.ourStores.find((item) => item.id === id);
    if (!found) throw notFoundError();
    return found;
  };
  const regionOf = (cityId: string) => findCity(state, cityId)?.regionId;
  const assertCode = (code: string | undefined, selfId?: string) => {
    if (code === undefined) return;
    if (!CODE_PATTERN.test(code)) {
      throw validationError([{ path: "code", code: "invalid", message: "Invalid code" }]);
    }
    if (state.ourStores.some((item) => item.id !== selfId && item.code === code)) {
      throw locationNameTakenError("our_store", "code");
    }
  };
  const assertCity = (cityId: string) => {
    const city = findCity(state, cityId);
    if (!city) throw validationError([{ path: "city_id", code: "invalid", message: "Unknown" }]);
    if (city.archivedAt !== null) throw locationArchivedError();
  };
  const pricesOf = (id: string): OurStorePrice[] => {
    find(id);
    const list = state.prices.get(id) ?? [];
    state.prices.set(id, list);
    return list;
  };
  const gapsOf = (id: string): OurStorePriceGap[] => {
    find(id);
    const list = state.gaps.get(id) ?? [];
    state.gaps.set(id, list);
    return list;
  };

  return {
    listOurStores: async (query) => {
      await ctx.pause();
      requireUser(ctx);
      assertRegionAllowed(ctx, query.region_id);
      const visible = cityVisible(ctx, state);
      const found = state.ourStores
        .filter((item) => matchesArchive(item.archivedAt, query.status))
        .filter((item) => visible(item.cityId))
        .filter((item) => !query.region_id || regionOf(item.cityId) === query.region_id)
        .filter((item) => !query.city_id || item.cityId === query.city_id)
        .filter((item) => matchesText(query.q, item.code, item.name, item.address))
        .map((item) => viewOurStoreItem(state, item))
        .filter(
          (item) =>
            query.has_pairs === undefined ||
            (query.has_pairs === "true") === item.paired_stores_count > 0,
        );
      return paginate(found, query.page, query.page_size);
    },
    getOurStore: async (id) => {
      await ctx.pause();
      requireUser(ctx);
      return viewOurStore(state, find(id));
    },
    createOurStore: async (body) => {
      await ctx.pause();
      requireSuper(ctx);
      assertCode(body.code);
      if (body.name.trim() === "") {
        throw validationError([{ path: "name", code: "invalid", message: "Required" }]);
      }
      assertCity(body.city_id);
      const row: OurStoreRow = {
        id: ctx.nextId(),
        code: body.code,
        name: body.name,
        cityId: body.city_id,
        address: body.address ?? "",
        archivedAt: null,
      };
      state.ourStores.push(row);
      return viewOurStore(state, row);
    },
    updateOurStore: async (id, body) => {
      await ctx.pause();
      requireSuper(ctx);
      const row = find(id);
      assertCode(body.code, id);
      if (body.city_id) assertCity(body.city_id);
      Object.assign(row, {
        ...(body.code === undefined ? {} : { code: body.code }),
        ...(body.name === undefined ? {} : { name: body.name }),
        ...(body.city_id === undefined ? {} : { cityId: body.city_id }),
        ...(body.address === undefined ? {} : { address: body.address }),
      });
      return viewOurStore(state, row);
    },
    archiveOurStore: async (id) => {
      await ctx.pause();
      requireSuper(ctx);
      const row = find(id);
      const paired = viewOurStore(state, row).paired_stores_count;
      if (paired > 0) throw locationInUseError("our_store", { active_paired_stores: paired });
      row.archivedAt = ARCHIVED_AT;
      return viewOurStore(state, row);
    },
    restoreOurStore: async (id) => {
      await ctx.pause();
      requireSuper(ctx);
      const row = find(id);
      assertCity(row.cityId);
      row.archivedAt = null;
      return viewOurStore(state, row);
    },

    listOurStorePrices: async (id, query) => {
      await ctx.pause();
      requireUser(ctx);
      const found = pricesOf(id)
        .filter((item) => !query.basket_id || item.basket_id === query.basket_id)
        .filter((item) => matchesText(query.q, item.sku_code, item.sku_name));
      return paginate(found, query.page, query.page_size);
    },
    listOurStorePriceGaps: async (id, query) => {
      await ctx.pause();
      requireUser(ctx);
      const found = gapsOf(id)
        .filter((item) => !query.basket_id || item.basket_id === query.basket_id)
        .filter((item) => matchesText(query.q, item.sku_code, item.sku_name));
      return paginate(found, query.page, query.page_size);
    },
    upsertOurStorePrices: async (id, items) => {
      await ctx.pause();
      requireSuper(ctx);
      const list = pricesOf(id);
      const gaps = gapsOf(id);
      const issues = items.flatMap((item, index) => {
        const regular = item.regular_price ?? item.price;
        const path = `items.${index}`;
        return [
          ...(Number.isInteger(item.price) && item.price > 0
            ? []
            : [{ path: `${path}.price`, code: "invalid", message: "Expected a positive integer" }]),
          ...(regular >= item.price
            ? []
            : [{ path: `${path}.regular_price`, code: "invalid", message: "Below shelf price" }]),
          ...(list.some((row) => row.basket_item_id === item.basket_item_id) ||
          gaps.some((row) => row.basket_item_id === item.basket_item_id)
            ? []
            : [{ path: `${path}.basket_item_id`, code: "invalid", message: "Unknown item" }]),
        ];
      });
      if (issues.length > 0) throw validationError(issues);
      for (const item of items) {
        const regular = item.regular_price ?? item.price;
        const gapIndex = gaps.findIndex((entry) => entry.basket_item_id === item.basket_item_id);
        const gap = gapIndex < 0 ? undefined : gaps.splice(gapIndex, 1)[0];
        if (gap) {
          list.push({
            ...gap,
            price: item.price,
            regular_price: regular,
            is_promo: regular > item.price,
            updated_at: MOCK_NOW_ISO,
          });
          continue;
        }
        const row = list.find((entry) => entry.basket_item_id === item.basket_item_id);
        if (!row) continue;
        Object.assign(row, {
          price: item.price,
          regular_price: regular,
          is_promo: regular > item.price,
          updated_at: MOCK_NOW_ISO,
        });
      }
    },
    removeOurStorePrice: async (id, basketItemId) => {
      await ctx.pause();
      requireSuper(ctx);
      const list = pricesOf(id);
      const index = list.findIndex((row) => row.basket_item_id === basketItemId);
      const removed = list.splice(index, 1)[0];
      if (!removed) throw notFoundError();
      gapsOf(id).push({
        basket_item_id: removed.basket_item_id,
        sku_id: removed.sku_id,
        sku_code: removed.sku_code,
        sku_name: removed.sku_name,
        basket_id: removed.basket_id,
        basket_code: removed.basket_code,
        basket_name: removed.basket_name,
        version_id: removed.version_id,
        version: removed.version,
        version_status: removed.version_status,
        our_promo_until: removed.our_promo_until,
      });
    },
  };
}
