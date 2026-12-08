import type { AdminApi } from "../admin-api";
import { matchesArchive, matchesText, paginate } from "./common";
import { requireSuper, requireUser, type MockContext } from "./context";
import { notFoundError } from "./errors";
import { visibleRegionIds, assertRegionAllowed } from "./locations-scope";
import {
  findCity,
  viewChain,
  viewCity,
  viewRegion,
  type ChainRow,
  type CityRow,
  type LocationState,
} from "./locations-state";
import {
  locationArchivedError,
  locationInUseError,
  locationNameTakenError,
  regionCodeTakenError,
} from "./settings-errors";
import { validationError } from "./staff-validation";

type RegionCityChainHandlers = Pick<
  AdminApi,
  | "listRegionsAdmin"
  | "createRegion"
  | "updateRegion"
  | "archiveRegion"
  | "restoreRegion"
  | "listCities"
  | "createCity"
  | "updateCity"
  | "archiveCity"
  | "restoreCity"
  | "listChains"
  | "createChain"
  | "updateChain"
  | "archiveChain"
  | "restoreChain"
>;

function requireName(value: string | undefined, path: string): void {
  if (value?.trim() === "") {
    throw validationError([{ path, code: "invalid", message: "Required" }]);
  }
}

/** Регионы, города, сети и базары (`/admin/regions|cities|chains`): счётчики, архив, ограничения на архивацию. */
export function createLocationHandlers(
  ctx: MockContext,
  state: LocationState,
): RegionCityChainHandlers {
  const findRegion = (id: string) => {
    const found = state.regions.find((item) => item.id === id);
    if (!found) throw notFoundError();
    return found;
  };
  const findCityRow = (id: string): CityRow => {
    const found = findCity(state, id);
    if (!found) throw notFoundError();
    return found;
  };
  const findChain = (id: string): ChainRow => {
    const found = state.chains.find((item) => item.id === id);
    if (!found) throw notFoundError();
    return found;
  };
  const archivedAt = (archived: boolean) => (archived ? "2026-12-06T09:00:00.000Z" : null);

  return {
    listRegionsAdmin: async (status) => {
      await ctx.pause();
      const scope = visibleRegionIds(ctx);
      return state.regions
        .filter((region) => matchesArchive(region.archived_at, status))
        .filter((region) => !scope || scope.includes(region.id))
        .map((region) => viewRegion(state, region));
    },
    createRegion: async (body) => {
      await ctx.pause();
      requireSuper(ctx);
      if (state.regions.some((region) => region.code === body.code)) throw regionCodeTakenError();
      const created = {
        ...body,
        id: ctx.nextId(),
        sort_order: body.sort_order ?? state.regions.length,
        archived_at: null,
        stores_count: 0,
        cities_count: 0,
        our_stores_count: 0,
      };
      state.regions.push(created);
      return created;
    },
    updateRegion: async (id, body) => {
      await ctx.pause();
      requireSuper(ctx);
      const region = findRegion(id);
      if (body.code && state.regions.some((r) => r.id !== id && r.code === body.code)) {
        throw regionCodeTakenError();
      }
      return viewRegion(state, Object.assign(region, body));
    },
    archiveRegion: async (id) => {
      await ctx.pause();
      requireSuper(ctx);
      const region = viewRegion(state, findRegion(id));
      if (region.stores_count > 0 || region.our_stores_count > 0) {
        throw locationInUseError("region", {
          active_stores: region.stores_count,
          active_our_stores: region.our_stores_count,
        });
      }
      return viewRegion(state, Object.assign(findRegion(id), { archived_at: archivedAt(true) }));
    },
    restoreRegion: async (id) => {
      await ctx.pause();
      requireSuper(ctx);
      return viewRegion(state, Object.assign(findRegion(id), { archived_at: null }));
    },

    listCities: async (query) => {
      await ctx.pause();
      requireUser(ctx);
      assertRegionAllowed(ctx, query.region_id);
      const scope = visibleRegionIds(ctx);
      const found = state.cities
        .filter((city) => matchesArchive(city.archivedAt, query.status))
        .filter((city) => !query.region_id || city.regionId === query.region_id)
        .filter((city) => !scope || scope.includes(city.regionId))
        .filter((city) => matchesText(query.q, city.nameRu, city.nameUz, city.nameEn))
        .map((city) => viewCity(state, city));
      return paginate(found, query.page, query.page_size);
    },
    createCity: async (body) => {
      await ctx.pause();
      requireSuper(ctx);
      requireName(body.name_ru, "name_ru");
      const region = findRegion(body.region_id);
      if (region.archived_at !== null) throw locationArchivedError();
      const duplicate = state.cities.some(
        (city) => city.regionId === body.region_id && city.nameRu === body.name_ru,
      );
      if (duplicate) throw locationNameTakenError("city", "name_ru");
      const row: CityRow = {
        id: ctx.nextId(),
        regionId: body.region_id,
        nameRu: body.name_ru,
        nameUz: body.name_uz ?? body.name_ru,
        nameEn: body.name_en ?? body.name_ru,
        archivedAt: null,
      };
      state.cities.push(row);
      return viewCity(state, row);
    },
    updateCity: async (id, body) => {
      await ctx.pause();
      requireSuper(ctx);
      requireName(body.name_ru, "name_ru");
      const row = findCityRow(id);
      if (body.name_ru !== undefined) row.nameRu = body.name_ru;
      if (body.name_uz) row.nameUz = body.name_uz;
      if (body.name_en) row.nameEn = body.name_en;
      return viewCity(state, row);
    },
    archiveCity: async (id) => {
      await ctx.pause();
      requireSuper(ctx);
      const row = findCityRow(id);
      const view = viewCity(state, row);
      if (view.stores_count > 0 || view.our_stores_count > 0) {
        throw locationInUseError("city", {
          active_stores: view.stores_count,
          active_our_stores: view.our_stores_count,
        });
      }
      row.archivedAt = archivedAt(true);
      return viewCity(state, row);
    },
    restoreCity: async (id) => {
      await ctx.pause();
      requireSuper(ctx);
      const row = findCityRow(id);
      if (findRegion(row.regionId).archived_at !== null) throw locationArchivedError();
      row.archivedAt = null;
      return viewCity(state, row);
    },

    listChains: async (query) => {
      await ctx.pause();
      requireUser(ctx);
      const found = state.chains
        .filter((chain) => matchesArchive(chain.archivedAt, query.status))
        .filter((chain) => !query.kind || chain.kind === query.kind)
        .filter((chain) => !query.ids || query.ids.split(",").includes(chain.id))
        .filter((chain) => matchesText(query.q, chain.name))
        .map((chain) => viewChain(state, chain));
      return paginate(found, query.page, query.page_size);
    },
    createChain: async (body) => {
      await ctx.pause();
      requireSuper(ctx);
      requireName(body.name, "name");
      if (state.chains.some((chain) => chain.name === body.name)) {
        throw locationNameTakenError("chain", "name");
      }
      const row: ChainRow = { id: ctx.nextId(), ...body, archivedAt: null };
      state.chains.push(row);
      return viewChain(state, row);
    },
    updateChain: async (id, body) => {
      await ctx.pause();
      requireSuper(ctx);
      requireName(body.name, "name");
      return viewChain(state, Object.assign(findChain(id), body));
    },
    archiveChain: async (id) => {
      await ctx.pause();
      requireSuper(ctx);
      const row = findChain(id);
      row.archivedAt = archivedAt(true);
      for (const store of state.stores) {
        if (store.chainId === id) store.archivedAt = row.archivedAt;
      }
      return viewChain(state, row);
    },
    restoreChain: async (id) => {
      await ctx.pause();
      requireSuper(ctx);
      const row = findChain(id);
      row.archivedAt = null;
      return viewChain(state, row);
    },
  };
}
