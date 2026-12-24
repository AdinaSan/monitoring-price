import type { AdminApi } from "../admin-api";
import { matchesArchive, matchesText, MOCK_NOW_ISO, paginate } from "./common";
import { requireSuper, requireUser, type MockContext } from "./context";
import { notFoundError } from "./errors";
import { requireName } from "./locations";
import { viewChain, type ChainRow, type LocationState } from "./locations-state";
import { locationNameTakenError } from "./settings-errors";
import { validationError } from "./staff-validation";
import { applyPricesDiffer } from "./store-role";

type ChainHandlers = Pick<
  AdminApi,
  "listChains" | "createChain" | "updateChain" | "archiveChain" | "restoreChain"
>;

/** «В филиалах разные цены» — признак сети; у базара цена своя у каждого рынка. */
export function assertPricesDiffer(kind: ChainRow["kind"], pricesDiffer: boolean): void {
  if (pricesDiffer && kind === "bazaar") {
    throw validationError([{ path: "prices_differ", code: "invalid", message: "Chains only" }]);
  }
}

/** Название конкурента свободно; `exceptId` — сам изменяемый конкурент. */
export function assertChainNameFree(state: LocationState, name: string, exceptId?: string): void {
  if (state.chains.some((chain) => chain.id !== exceptId && chain.name === name)) {
    throw locationNameTakenError("chain", "name");
  }
}

/** Сети и базары (`/admin/chains`): признак «разные цены» меняет роли маркетов, архив уносит и маркеты. */
export function createChainHandlers(ctx: MockContext, state: LocationState): ChainHandlers {
  const findChain = (id: string): ChainRow => {
    const found = state.chains.find((item) => item.id === id);
    if (!found) throw notFoundError();
    return found;
  };

  return {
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
      assertChainNameFree(state, body.name);
      assertPricesDiffer(body.kind, body.prices_differ ?? false);
      const row: ChainRow = {
        id: ctx.nextId(),
        name: body.name,
        kind: body.kind,
        pricesDiffer: body.prices_differ ?? false,
        archivedAt: null,
      };
      state.chains.push(row);
      return viewChain(state, row);
    },
    updateChain: async (id, body) => {
      await ctx.pause();
      requireSuper(ctx);
      requireName(body.name, "name");
      const row = findChain(id);
      if (body.name !== undefined) assertChainNameFree(state, body.name, id);
      const kind = body.kind ?? row.kind;
      const kept = kind === "chain" && row.pricesDiffer;
      assertPricesDiffer(kind, body.prices_differ ?? kept);
      const changed = (body.prices_differ ?? kept) !== row.pricesDiffer;
      Object.assign(row, {
        kind,
        name: body.name ?? row.name,
        pricesDiffer: body.prices_differ ?? kept,
      });
      if (changed) applyPricesDiffer(state, id);
      return viewChain(state, row);
    },
    archiveChain: async (id) => {
      await ctx.pause();
      requireSuper(ctx);
      const row = findChain(id);
      row.archivedAt = MOCK_NOW_ISO;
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
