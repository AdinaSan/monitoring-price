import type { AdminApi } from "../admin-api";
import {
  BASKET_CODE_MAX,
  BASKET_NAME_MAX,
  type Basket,
  type BasketStoreSelection,
  type BasketStoresChange,
} from "../types";
import { basketOwner } from "./basket-owner";
import { basketArchivedError, basketCodeTakenError } from "./basket-errors";
import { assignableOperators } from "./basket-operators";
import { mockSchedule } from "./basket-schedule";
import type { BasketsState, MockBasket } from "./baskets-state";
import { viewBasket, viewBasketStore, viewCompetitor } from "./baskets-views";
import { matchesArchive, matchesText, MOCK_NOW_ISO, paginate } from "./common";
import { requireSuper, requireUser, type MockContext } from "./context";
import { notFoundError } from "./errors";
import type { LocationState } from "./locations-state";
import { validationError } from "./staff-validation";

type BasketHandlers = Pick<
  AdminApi,
  | "listBaskets"
  | "getBasket"
  | "listBasketOwnerCandidates"
  | "createBasket"
  | "updateBasket"
  | "archiveBasket"
  | "restoreBasket"
  | "putBasketSchedule"
  | "listBasketCompetitors"
  | "addBasketCompetitor"
  | "removeBasketCompetitor"
  | "listBasketStores"
  | "bindBasketStores"
  | "unbindBasketStores"
>;

const CODE_PATTERN = /^[A-Z][A-Z0-9_]*$/;

/** Корзины, расписание, конкуренты и маркеты корзины (`/admin/baskets…`) в памяти. */
export function createBasketHandlers(
  ctx: MockContext,
  state: BasketsState,
  locations: LocationState,
): BasketHandlers {
  const find = (id: string): MockBasket => {
    const found = state.baskets.find((item) => item.id === id);
    if (!found) throw notFoundError();
    return found;
  };
  const editable = (id: string): MockBasket => {
    requireSuper(ctx);
    const row = find(id);
    if (row.archivedAt !== null) throw basketArchivedError();
    return row;
  };
  const touch = (row: MockBasket): Basket => {
    row.updatedAt = MOCK_NOW_ISO;
    return viewBasket(row, locations, ctx.operators);
  };
  const matching = (sel: BasketStoreSelection): string[] => {
    const wanted = sel.store_ids;
    return locations.stores
      .filter((store) => store.archivedAt === null)
      .filter((store) => !wanted || wanted.includes(store.id))
      .filter((store) => !sel.chain_id || store.chainId === sel.chain_id)
      .filter((store) => {
        if (!sel.region_id) return true;
        return locations.cities.find((c) => c.id === store.cityId)?.regionId === sel.region_id;
      })
      .map((store) => store.id);
  };
  const change = (row: MockBasket): BasketStoresChange => ({
    affected: 0,
    stores_count: viewBasket(row, locations, ctx.operators).stores_count,
  });

  const source = { state: locations, operators: ctx.operators, pins: state.storePins };

  return {
    listBaskets: async (query) => {
      await ctx.pause();
      requireUser(ctx);
      const found = state.baskets
        .filter((item) => matchesArchive(item.archivedAt, query.archive))
        .filter((item) => matchesText(query.q, item.code, item.name))
        .sort((a, b) => a.code.localeCompare(b.code))
        .map((item) => viewBasket(item, locations, ctx.operators));
      return paginate(found, query.page, query.page_size);
    },
    listBasketOwnerCandidates: async () => {
      await ctx.pause();
      requireSuper(ctx);
      return ctx.users
        .filter((item) => item.user.status === "active")
        .map(({ user }) => ({ id: user.id, full_name: user.full_name, role: user.role }))
        .sort((a, b) => a.full_name.localeCompare(b.full_name, "ru"));
    },
    getBasket: async (id) => {
      await ctx.pause();
      requireUser(ctx);
      return viewBasket(find(id), locations, ctx.operators);
    },
    createBasket: async (body) => {
      await ctx.pause();
      requireSuper(ctx);
      const issues = [];
      if (!CODE_PATTERN.test(body.code) || body.code.length > BASKET_CODE_MAX) {
        issues.push({ path: "code", code: "invalid", message: "Invalid" });
      }
      if (body.name.trim() === "" || body.name.length > BASKET_NAME_MAX) {
        issues.push({ path: "name", code: "invalid", message: "Invalid" });
      }
      if (issues.length > 0) throw validationError(issues);
      if (state.baskets.some((item) => item.code === body.code)) throw basketCodeTakenError();
      const row: MockBasket = {
        id: ctx.nextId(),
        code: body.code,
        name: body.name.trim(),
        description: body.description ?? null,
        owner: null,
        operatorIds: assignableOperators(ctx, body.operator_ids ?? []),
        schedule: body.schedule ? mockSchedule(body.schedule) : null,
        competitorChainIds: [],
        storeIds: [],
        versions: [],
        waves: [],
        archivedAt: null,
        createdAt: MOCK_NOW_ISO,
        updatedAt: MOCK_NOW_ISO,
      };
      state.baskets.push(row);
      return viewBasket(row, locations, ctx.operators);
    },
    updateBasket: async (id, body) => {
      await ctx.pause();
      requireSuper(ctx);
      const row = find(id);
      if (body.name !== undefined) {
        if (body.name.trim() === "") {
          throw validationError([{ path: "name", code: "invalid", message: "Required" }]);
        }
        row.name = body.name.trim();
      }
      if (body.description !== undefined) row.description = body.description;
      if (body.kind !== undefined) row.kind = body.kind;
      if (body.owner_id !== undefined) row.owner = basketOwner(ctx, body.owner_id);
      return touch(row);
    },
    archiveBasket: async (id) => {
      await ctx.pause();
      requireSuper(ctx);
      const row = find(id);
      row.archivedAt ??= MOCK_NOW_ISO;
      return touch(row);
    },
    restoreBasket: async (id) => {
      await ctx.pause();
      requireSuper(ctx);
      const row = find(id);
      row.archivedAt = null;
      return touch(row);
    },
    putBasketSchedule: async (id, body) => {
      await ctx.pause();
      const row = editable(id);
      row.schedule = mockSchedule(body);
      return touch(row);
    },
    listBasketCompetitors: async (id) => {
      await ctx.pause();
      requireUser(ctx);
      const row = find(id);
      return row.competitorChainIds.map((chainId) => viewCompetitor(row, chainId, locations));
    },
    addBasketCompetitor: async (id, chainId) => {
      await ctx.pause();
      const row = editable(id);
      if (!locations.chains.some((item) => item.id === chainId)) throw notFoundError();
      if (!row.competitorChainIds.includes(chainId)) row.competitorChainIds.push(chainId);
      touch(row);
      return row.competitorChainIds.map((item) => viewCompetitor(row, item, locations));
    },
    removeBasketCompetitor: async (id, chainId) => {
      await ctx.pause();
      const row = editable(id);
      row.competitorChainIds = row.competitorChainIds.filter((item) => item !== chainId);
      touch(row);
    },
    listBasketStores: async (id, query) => {
      await ctx.pause();
      requireUser(ctx);
      const row = find(id);
      const found = row.storeIds
        .map((storeId) => viewBasketStore(row, storeId, source))
        .filter((item) => item !== null)
        .filter((item) => !query.chain_id || item.chain.id === query.chain_id)
        .filter((item) => !query.region_id || item.region.id === query.region_id);
      return paginate(found, query.page, query.page_size);
    },
    bindBasketStores: async (id, selection) => {
      await ctx.pause();
      const row = editable(id);
      if (!selection.store_ids && !selection.chain_id && !selection.region_id) {
        throw validationError([{ path: "store_ids", code: "invalid", message: "Required" }]);
      }
      const fresh = matching(selection).filter((storeId) => !row.storeIds.includes(storeId));
      row.storeIds.push(...fresh);
      touch(row);
      return { ...change(row), affected: fresh.length };
    },
    unbindBasketStores: async (id, selection) => {
      await ctx.pause();
      const row = editable(id);
      const drop = row.storeIds.filter((storeId) => matching(selection).includes(storeId));
      row.storeIds = row.storeIds.filter((storeId) => !drop.includes(storeId));
      touch(row);
      return { ...change(row), affected: drop.length };
    },
  };
}
