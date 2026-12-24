import type { AdminApi } from "../admin-api";
import { BASKET_NAME_MAX } from "../types";
import {
  type CompositionCatalog,
  countsOf,
  pendingOf,
  rebuildVersion,
  skusOfSource,
  sourceOf,
} from "./basket-composition";
import { basketArchivedError } from "./basket-errors";
import { basketOwner } from "./basket-owner";
import { assignableOperators } from "./basket-operators";
import { mockSchedule } from "./basket-schedule";
import type { BasketsState, MockBasket } from "./baskets-state";
import { viewBasket } from "./baskets-views";
import { MOCK_NOW_ISO } from "./common";
import { requireSuper, type MockContext } from "./context";
import { notFoundError } from "./errors";
import type { LocationState } from "./locations-state";
import { validationError } from "./staff-validation";

type SetupHandlers = Pick<
  AdminApi,
  | "setupBasket"
  | "previewComposition"
  | "readSkuCodesFile"
  | "getBasketComposition"
  | "putBasketComposition"
  | "refreshBasketComposition"
  | "listBasketChosenSkus"
>;

/** Сколько SKU «находит» демо-файл со списком товаров. */
const FILE_SKUS = 7;
const CODE_FALLBACK = "BASKET";

/** Код из названия: латиница и цифры, занятый — с номером (как на сервере, без транслитерации). */
function codeFor(name: string, taken: ReadonlySet<string>): string {
  const base =
    name
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || CODE_FALLBACK;
  if (!taken.has(base)) return base;
  let index = 2;
  while (taken.has(`${base}_${String(index)}`)) index += 1;
  return `${base}_${String(index)}`;
}

/** Мастер корзины и состав из справочника (`/admin/baskets/setup`, `…/composition`) в памяти. */
export function createBasketSetupHandlers(
  ctx: MockContext,
  state: BasketsState,
  locations: LocationState,
  catalog: CompositionCatalog,
): SetupHandlers {
  const find = (id: string): MockBasket => {
    const found = state.baskets.find((item) => item.id === id);
    if (!found) throw notFoundError();
    return found;
  };
  const editable = (id: string): MockBasket => {
    const row = find(id);
    if (row.archivedAt !== null) throw basketArchivedError();
    return row;
  };
  const regionOf = (cityId: string) => locations.cities.find((c) => c.id === cityId)?.regionId;
  const stateOf = (row: MockBasket) => {
    const composition = row.composition ?? "file";
    return {
      composition,
      set_code: row.setCode ?? null,
      counts:
        composition === "file" ? null : countsOf(catalog, skusOfSource(catalog, sourceOf(row))),
      pending: pendingOf(catalog, row),
    };
  };
  const assertSkus = (ids: readonly string[] | undefined) => {
    const known = new Set(catalog.skus().map((sku) => sku.id));
    if ((ids ?? []).some((id) => !known.has(id))) throw notFoundError();
  };

  return {
    setupBasket: async (body) => {
      await ctx.pause();
      const actor = requireSuper(ctx).user;
      const name = body.name.trim();
      if (name === "" || name.length > BASKET_NAME_MAX) {
        throw validationError([{ path: "name", code: "invalid", message: "Invalid" }]);
      }
      if (body.kind === "once" && body.schedule && body.schedule.frequency !== "once") {
        throw validationError([
          { path: "schedule.frequency", code: "custom", message: "once_required" },
        ]);
      }
      if (body.composition.composition === "list" && !body.composition.sku_ids?.length) {
        throw validationError([
          { path: "composition.sku_ids", code: "custom", message: "required" },
        ]);
      }
      assertSkus(body.composition.sku_ids);
      const active = locations.stores.filter((store) => store.archivedAt === null);
      const byPlaces = (body.places ?? []).flatMap((place) =>
        active.filter(
          (store) =>
            store.chainId === place.chain_id &&
            place.region_ids.includes(regionOf(store.cityId) ?? ""),
        ),
      );
      const picked = active.filter((store) => (body.store_ids ?? []).includes(store.id));
      const stores = [...new Set([...byPlaces, ...picked])];
      const row: MockBasket = {
        id: ctx.nextId(),
        code: codeFor(name, new Set(state.baskets.map((item) => item.code))),
        name,
        kind: body.kind,
        composition: body.composition.composition,
        setCode: body.composition.set_code ?? null,
        skuIds: body.composition.sku_ids ?? [],
        description: body.description ?? null,
        owner: basketOwner(ctx, body.owner_id),
        operatorIds: assignableOperators(ctx, body.operator_ids ?? []),
        schedule: body.schedule ? mockSchedule(body.schedule) : null,
        competitorChainIds: [
          ...new Set([
            ...(body.places ?? []).map((place) => place.chain_id),
            ...picked.map((store) => store.chainId),
          ]),
        ],
        storeIds: stores.map((store) => store.id),
        versions: [],
        waves: [],
        archivedAt: null,
        createdAt: MOCK_NOW_ISO,
        updatedAt: MOCK_NOW_ISO,
      };
      rebuildVersion(catalog, row, { id: actor.id, full_name: actor.full_name }, ctx.nextId);
      state.baskets.push(row);
      for (const entry of body.region_stores) {
        state.regionStores.push({
          basketId: row.id,
          regionId: entry.region_id,
          ourStoreId: entry.our_store_id,
        });
      }
      return viewBasket(row, locations, ctx.operators);
    },
    previewComposition: async (body) => {
      await ctx.pause();
      requireSuper(ctx);
      assertSkus(body.sku_ids);
      return countsOf(catalog, skusOfSource(catalog, body));
    },
    readSkuCodesFile: async () => {
      await ctx.pause();
      requireSuper(ctx);
      const found = catalog
        .skus()
        .filter((sku) => sku.archived_at === null)
        .slice(0, FILE_SKUS);
      return {
        items: found.map(({ id, code, name }) => ({ id, code, name, archived: false })),
        unknown_codes: ["999001"],
        unknown_count: 1,
        archived_codes: [],
        archived_count: 0,
        duplicates: 0,
        unreadable: 0,
        over_limit: 0,
      };
    },
    getBasketComposition: async (id) => {
      await ctx.pause();
      requireSuper(ctx);
      return stateOf(find(id));
    },
    putBasketComposition: async (id, body) => {
      await ctx.pause();
      const actor = requireSuper(ctx).user;
      const row = editable(id);
      assertSkus(body.sku_ids);
      row.composition = body.composition;
      row.setCode = body.set_code ?? null;
      row.skuIds = body.sku_ids ?? [];
      row.updatedAt = MOCK_NOW_ISO;
      rebuildVersion(catalog, row, { id: actor.id, full_name: actor.full_name }, ctx.nextId);
      return stateOf(row);
    },
    refreshBasketComposition: async (id) => {
      await ctx.pause();
      const actor = requireSuper(ctx).user;
      const row = editable(id);
      rebuildVersion(catalog, row, { id: actor.id, full_name: actor.full_name }, ctx.nextId);
      return stateOf(row);
    },
    listBasketChosenSkus: async (id) => {
      await ctx.pause();
      requireSuper(ctx);
      const byId = new Map(catalog.skus().map((sku) => [sku.id, sku]));
      return (find(id).skuIds ?? []).flatMap((skuId) => {
        const sku = byId.get(skuId);
        return sku
          ? [{ id: sku.id, code: sku.code, name: sku.name, archived: sku.archived_at !== null }]
          : [];
      });
    },
  };
}
