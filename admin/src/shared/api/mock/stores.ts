import type { AdminApi } from "../admin-api";
import { matchesArchive, matchesText, paginate } from "./common";
import { requireSuper, requireUser, type MockContext } from "./context";
import { notFoundError } from "./errors";
import { assertRegionAllowed, cityVisible } from "./locations-scope";
import { viewStore, viewStoreItem, type LocationState, type StoreRow } from "./locations-state";
import { locationArchivedError } from "./settings-errors";
import { createStoreChecks, insertStore } from "./store-checks";
import { applyStoreRole, settleRole } from "./store-role";
import { validationError } from "./staff-validation";

type StoreHandlers = Pick<
  AdminApi,
  | "listStores"
  | "getStore"
  | "createStore"
  | "updateStore"
  | "archiveStore"
  | "restoreStore"
  | "pairStore"
  | "unpairStore"
  | "setStoreRole"
>;

const ARCHIVED_AT = "2026-12-06T09:00:00.000Z";

/** Маркеты конкурентов и пары «наш магазин — маркет» (`/admin/stores…`). */
export function createStoreHandlers(ctx: MockContext, state: LocationState): StoreHandlers {
  const find = (id: string): StoreRow => {
    const found = state.stores.find((item) => item.id === id);
    if (!found) throw notFoundError();
    return found;
  };
  const { regionOfCity, assertNamed, assertCityActive, assertChainActive, assertPair } =
    createStoreChecks(state);

  return {
    listStores: async (query) => {
      await ctx.pause();
      requireUser(ctx);
      assertRegionAllowed(ctx, query.region_id);
      const visible = cityVisible(ctx, state);
      const found = state.stores
        .filter((store) => matchesArchive(store.archivedAt, query.status))
        .filter((store) => visible(store.cityId))
        .filter((store) => !query.region_id || regionOfCity(store.cityId) === query.region_id)
        .filter((store) => !query.city_id || store.cityId === query.city_id)
        .filter((store) => !query.chain_id || store.chainId === query.chain_id)
        .filter((store) => {
          const kind = state.chains.find((chain) => chain.id === store.chainId)?.kind;
          return !query.kind || kind === query.kind;
        })
        .filter(
          (store) =>
            query.has_pair === undefined ||
            (query.has_pair === "true") === (store.ourStoreId !== null),
        )
        .filter((store) => matchesText(query.q, store.name, store.address))
        .map((store) => viewStoreItem(state, store));
      return paginate(found, query.page, query.page_size);
    },
    getStore: async (id) => {
      await ctx.pause();
      requireUser(ctx);
      return viewStore(state, find(id));
    },
    createStore: async (body) => {
      await ctx.pause();
      requireSuper(ctx);
      assertNamed(body.name);
      assertChainActive(body.chain_id);
      assertCityActive(body.city_id);
      if (body.our_store_id) assertPair(body.city_id, body.our_store_id);
      const row = insertStore(state, ctx.nextId(), {
        chainId: body.chain_id,
        cityId: body.city_id,
        name: body.name,
        address: body.address ?? "",
        ourStoreId: body.our_store_id ?? null,
      });
      return viewStore(state, row);
    },
    updateStore: async (id, body) => {
      await ctx.pause();
      requireSuper(ctx);
      assertNamed(body.name);
      const row = find(id);
      if (body.chain_id) assertChainActive(body.chain_id);
      if (body.city_id) assertCityActive(body.city_id);
      const place = `${row.chainId} ${regionOfCity(row.cityId) ?? ""}`;
      Object.assign(row, {
        ...(body.chain_id ? { chainId: body.chain_id } : {}),
        ...(body.city_id ? { cityId: body.city_id } : {}),
        ...(body.name === undefined ? {} : { name: body.name }),
        ...(body.address === undefined ? {} : { address: body.address }),
      });
      const moved = place !== `${row.chainId} ${regionOfCity(row.cityId) ?? ""}`;
      if (moved && row.archivedAt === null) settleRole(state, row);
      return viewStore(state, row);
    },
    archiveStore: async (id) => {
      await ctx.pause();
      requireSuper(ctx);
      const row = find(id);
      row.archivedAt = ARCHIVED_AT;
      return viewStore(state, row);
    },
    restoreStore: async (id) => {
      await ctx.pause();
      requireSuper(ctx);
      const row = find(id);
      assertChainActive(row.chainId);
      assertCityActive(row.cityId);
      row.archivedAt = null;
      settleRole(state, row);
      return viewStore(state, row);
    },
    pairStore: async (id, ourStoreId) => {
      await ctx.pause();
      requireSuper(ctx);
      const row = find(id);
      if (row.archivedAt !== null) throw locationArchivedError();
      assertPair(row.cityId, ourStoreId);
      row.ourStoreId = ourStoreId;
      return viewStore(state, row);
    },
    setStoreRole: async (id, body) => {
      await ctx.pause();
      requireSuper(ctx);
      const row = find(id);
      if (row.archivedAt !== null) throw locationArchivedError();
      if (body.role === "primary" && body.reserve_mode !== undefined) {
        throw validationError([
          { path: "reserve_mode", code: "invalid", message: "Only for a reserve store" },
        ]);
      }
      applyStoreRole(state, row, body);
      return viewStore(state, row);
    },
    unpairStore: async (id) => {
      await ctx.pause();
      requireSuper(ctx);
      const row = find(id);
      row.ourStoreId = null;
      return viewStore(state, row);
    },
  };
}
