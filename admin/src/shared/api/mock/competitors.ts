import type { AdminApi } from "../admin-api";
import type { Competitor, CompetitorsQuery, CompetitorStoreInput } from "../types";
import { assertChainNameFree, assertPricesDiffer } from "./chains";
import { matchesArchive, matchesText, paginate } from "./common";
import { requireSuper, requireUser, type MockContext } from "./context";
import { notFoundError } from "./errors";
import { requireName } from "./locations";
import { assertRegionAllowed, cityVisible } from "./locations-scope";
import {
  viewChain,
  viewStoreItem,
  type ChainRow,
  type LocationState,
  type StoreRow,
} from "./locations-state";
import { createStoreChecks, insertStore } from "./store-checks";

type CompetitorHandlers = Pick<
  AdminApi,
  "listCompetitors" | "createCompetitor" | "addCompetitorStores"
>;

/** Экран «Конкуренты» (`/admin/competitors`): список с маркетами внутри и создание одним запросом. */
export function createCompetitorHandlers(
  ctx: MockContext,
  state: LocationState,
): CompetitorHandlers {
  const { regionOfCity, assertNamed, assertCityActive, assertChainActive, assertPair } =
    createStoreChecks(state);

  const primaryRegions = (chainId: string): Competitor["primary_regions"] => {
    const visible = cityVisible(ctx, state);
    const primaries = state.stores.filter(
      (store) =>
        store.chainId === chainId &&
        store.role === "primary" &&
        store.archivedAt === null &&
        visible(store.cityId),
    );
    return state.regions.flatMap((region) => {
      const count = primaries.filter((store) => regionOfCity(store.cityId) === region.id).length;
      return count === 0
        ? []
        : [
            {
              region_id: region.id,
              region_name_ru: region.name_ru,
              region_name_uz: region.name_uz,
              region_name_en: region.name_en,
              stores_count: count,
            },
          ];
    });
  };

  const view = (chain: ChainRow, stores: readonly StoreRow[]): Competitor => ({
    ...viewChain(state, chain),
    stores_matched: stores.length,
    stores: stores.map((store) => viewStoreItem(state, store)),
    primary_regions: primaryRegions(chain.id),
  });
  const viewAll = (chain: ChainRow) =>
    view(
      chain,
      state.stores.filter((store) => store.chainId === chain.id && store.archivedAt === null),
    );

  /** Маркеты конкурента под фильтры; название конкурента подошло под поиск — подходят все. */
  const storesOf = (chain: ChainRow, query: CompetitorsQuery): StoreRow[] => {
    const visible = cityVisible(ctx, state);
    const byName = matchesText(query.q, chain.name);
    return state.stores.filter(
      (store) =>
        store.chainId === chain.id &&
        visible(store.cityId) &&
        matchesArchive(store.archivedAt, query.status) &&
        (!query.region_id || regionOfCity(store.cityId) === query.region_id) &&
        (query.has_pair === undefined ||
          (query.has_pair === "true") === (store.ourStoreId !== null)) &&
        (byName || matchesText(query.q, store.name, store.address)),
    );
  };
  /** Без маркетов конкурент виден, только если искали его самого, а не маркеты. */
  const visibleWithoutStores = (chain: ChainRow, query: CompetitorsQuery): boolean =>
    !query.region_id &&
    query.has_pair === undefined &&
    matchesText(query.q, chain.name) &&
    matchesArchive(chain.archivedAt, query.status);

  const checkStores = (stores: readonly CompetitorStoreInput[]) => {
    for (const store of stores) {
      assertNamed(store.name);
      assertCityActive(store.city_id);
      if (store.our_store_id) assertPair(store.city_id, store.our_store_id);
    }
  };
  const insertAll = (chainId: string, stores: readonly CompetitorStoreInput[]) => {
    for (const store of stores) {
      insertStore(state, ctx.nextId(), {
        chainId,
        cityId: store.city_id,
        name: store.name,
        address: store.address ?? "",
        ourStoreId: store.our_store_id ?? null,
      });
    }
  };

  return {
    listCompetitors: async (query) => {
      await ctx.pause();
      requireUser(ctx);
      assertRegionAllowed(ctx, query.region_id);
      const found = state.chains
        .filter((chain) => !query.kind || chain.kind === query.kind)
        .map((chain) => ({ chain, stores: storesOf(chain, query) }))
        .filter(({ chain, stores }) => stores.length > 0 || visibleWithoutStores(chain, query))
        .map(({ chain, stores }) => view(chain, stores));
      return paginate(found, query.page, query.page_size);
    },
    createCompetitor: async (body) => {
      await ctx.pause();
      requireSuper(ctx);
      requireName(body.name, "name");
      assertChainNameFree(state, body.name);
      assertPricesDiffer(body.kind, body.prices_differ ?? false);
      checkStores(body.stores);
      const chain: ChainRow = {
        id: ctx.nextId(),
        name: body.name,
        kind: body.kind,
        pricesDiffer: body.prices_differ ?? false,
        archivedAt: null,
      };
      state.chains.push(chain);
      insertAll(chain.id, body.stores);
      return viewAll(chain);
    },
    addCompetitorStores: async (id, stores) => {
      await ctx.pause();
      requireSuper(ctx);
      const chain = state.chains.find((item) => item.id === id);
      if (!chain) throw notFoundError();
      assertChainActive(id);
      checkStores(stores);
      insertAll(id, stores);
      return viewAll(chain);
    },
  };
}
