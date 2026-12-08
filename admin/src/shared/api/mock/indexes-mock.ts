import type { IndexesApi } from "../indexes-api";
import type { BasketsState } from "./baskets-state";
import type { MockContext } from "./context";
import { createHistoryHandlers } from "./history-waves";
import { createIndexHandlers } from "./indexes";
import { createIndexAnalyticsHandlers } from "./indexes-analytics";
import { seedHistoryWaves } from "./indexes-seed";
import type { IndexesWorld } from "./indexes-world";
import type { LocationState } from "./locations-state";

/**
 * Мок «Индексов»: PI по корзинам, разрезы, тренд, вклад SKU, медиана рынка, пересчёт и прошлые волны из Excel.
 * Цены конкурентов детерминированы (у каждой сети свой уровень цен), прошлые волны KVI 40–47, SKVI и First Price —
 * по Ташкенту; у идущей волны KVI 49 утверждена только часть маркетов — официальный PI отличается от черновика.
 */
export function createIndexesMock(
  ctx: MockContext,
  baskets: BasketsState,
  locations: LocationState,
): IndexesApi {
  const world: IndexesWorld = {
    ctx,
    baskets,
    state: { history: seedHistoryWaves(baskets), imports: [], rows: new Map() },
  };
  return {
    ...createIndexHandlers(world),
    ...createIndexAnalyticsHandlers(world),
    ...createHistoryHandlers(world, locations),
  };
}
