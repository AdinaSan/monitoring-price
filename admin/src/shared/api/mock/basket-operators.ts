import type { AdminApi } from "../admin-api";
import type { BasketOperator } from "../types";
import { basketArchivedError } from "./basket-errors";
import type { BasketsState, MockBasket } from "./baskets-state";
import { basketOperators } from "./baskets-views";
import { MOCK_NOW_ISO } from "./common";
import { requireSuper, requireUser, type MockContext } from "./context";
import { notFoundError } from "./errors";
import { findCity, type LocationState } from "./locations-state";

type BasketOperatorHandlers = Pick<AdminApi, "listBasketOperators" | "putBasketOperators">;

/** Id действующих операторов без повторов; кто-то отключён или не найден — 404, как на сервере. */
export function assignableOperators(ctx: MockContext, ids: readonly string[]): string[] {
  const known = new Set(
    ctx.operators
      .filter((item) => item.operator.status !== "disabled")
      .map((item) => item.operator.id),
  );
  if (ids.some((id) => !known.has(id))) throw notFoundError();
  return [...new Set(ids)];
}

/** Операторы корзины (`/admin/baskets/{id}/operators`) в памяти. */
export function createBasketOperatorHandlers(
  ctx: MockContext,
  state: BasketsState,
  locations: LocationState,
): BasketOperatorHandlers {
  const find = (id: string): MockBasket => {
    const found = state.baskets.find((item) => item.id === id);
    if (!found) throw notFoundError();
    return found;
  };
  const regionOf = (storeId: string): string | undefined => {
    const store = locations.stores.find((item) => item.id === storeId && item.archivedAt === null);
    return store ? findCity(locations, store.cityId)?.regionId : undefined;
  };
  const view = (row: MockBasket): BasketOperator[] =>
    basketOperators(row, ctx.operators).map((operator) => ({
      id: operator.id,
      full_name: operator.full_name,
      status: operator.status,
      regions: operator.regions,
      stores_in_regions: row.storeIds.filter((storeId) =>
        operator.regions.some((region) => region.id === regionOf(storeId)),
      ).length,
    }));

  return {
    listBasketOperators: async (id) => {
      await ctx.pause();
      requireUser(ctx);
      return view(find(id));
    },
    putBasketOperators: async (id, body) => {
      await ctx.pause();
      requireSuper(ctx);
      const row = find(id);
      if (row.archivedAt !== null) throw basketArchivedError();
      row.operatorIds = assignableOperators(ctx, body.operator_ids);
      row.updatedAt = MOCK_NOW_ISO;
      const hasActiveWave = row.waves.some((wave) => wave.status === "active");
      return {
        items: view(row),
        applied_to_tasks:
          body.apply_to_active_waves && hasActiveWave && row.operatorIds.length > 0
            ? row.storeIds.length
            : 0,
      };
    },
  };
}
