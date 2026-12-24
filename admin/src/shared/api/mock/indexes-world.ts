import type { OfficeUser } from "../types";
import type { BasketsState, MockBasket } from "./baskets-state";
import type { MockContext } from "./context";
import { forbiddenError, notFoundError } from "./errors";
import type { CalcMode } from "./indexes-calc";
import { buildIndexRows } from "./indexes-rows";
import { COLLECTED_REGION_IDS, competitorsOf, itemsOf } from "./indexes-seed";
import type { IndexRow, IndexesState, MockIndexWave } from "./indexes-state";
import { inScope, regionNotAllowed, requireAccess } from "./monitoring-scope";

/** Всё, из чего мок считает индексы: корзины (собранные волны и состав) и прошлые волны из Excel. */
export interface IndexesWorld {
  ctx: MockContext;
  baskets: BasketsState;
  state: IndexesState;
}

export type QueryFlag = "true" | "false" | undefined;

/** Флаги запроса: `official` по умолчанию `true`, `exact_only` — `false`. */
export function modeOf(official: QueryFlag, exactOnly: QueryFlag): CalcMode {
  return { official: official !== "false", exactOnly: exactOnly === "true" };
}

/** Право `indexes.view` и проверка региона фильтра: чужой — 403 `region_not_allowed`. */
export function requireIndexes(world: IndexesWorld, regionId?: string): OfficeUser {
  const user = requireAccess(world.ctx, "indexes.view");
  if (regionId !== undefined && !inScope(user, regionId)) throw regionNotAllowed();
  return user;
}

function basketOf(world: IndexesWorld, basketId: string): MockBasket | undefined {
  return world.baskets.baskets.find((item) => item.id === basketId);
}

/** Волны индексов: собранные волны корзин и загруженные прошлые волны. */
export function allWaves(world: IndexesWorld): MockIndexWave[] {
  const collected = world.baskets.baskets.flatMap((basket) =>
    basket.waves.map((wave): MockIndexWave => ({
      wave: {
        id: wave.id,
        basket_id: basket.id,
        source: "collected",
        iso_year: wave.iso_year,
        number: wave.number,
        starts_at: wave.starts_at,
        ends_at: wave.ends_at,
        region_id: null,
      },
      basketCode: basket.code,
      active: wave.status === "active",
      regionIds: COLLECTED_REGION_IDS,
    })),
  );
  const imported = world.state.history.map((wave): MockIndexWave => ({
    wave: {
      id: wave.id,
      basket_id: wave.basket_id,
      source: "imported",
      iso_year: wave.iso_year,
      number: wave.number,
      starts_at: wave.starts_at,
      ends_at: null,
      region_id: wave.region_id,
    },
    basketCode: basketOf(world, wave.basket_id)?.code ?? "",
    active: false,
    regionIds: [wave.region_id],
  }));
  return [...collected, ...imported];
}

/** Волна видна, если у неё есть регион в зоне сотрудника (и в фильтре, если он задан). */
export function waveVisible(source: MockIndexWave, user: OfficeUser, regionId?: string): boolean {
  return source.regionIds.some(
    (id) => inScope(user, id) && (regionId === undefined || id === regionId),
  );
}

/** Видимые сотруднику волны (в регионе фильтра, если он задан). */
export function visibleWaves(
  world: IndexesWorld,
  user: OfficeUser,
  regionId?: string,
): MockIndexWave[] {
  return allWaves(world).filter((item) => waveVisible(item, user, regionId));
}

/** Волна по id; нет — 404, загруженная волна чужого региона — 403. */
export function findWave(world: IndexesWorld, user: OfficeUser, waveId: string): MockIndexWave {
  const found = allWaves(world).find((item) => item.wave.id === waveId);
  if (!found) throw notFoundError();
  if (!waveVisible(found, user)) throw forbiddenError(["indexes.view"]);
  return found;
}

/** Строки волны (кэш по id волны). */
export function rowsOf(world: IndexesWorld, source: MockIndexWave): IndexRow[] {
  const cached = world.state.rows.get(source.wave.id);
  if (cached) return cached;
  const basket = basketOf(world, source.wave.basket_id);
  const rows = basket ? buildIndexRows(source, competitorsOf(basket.code), itemsOf(basket)) : [];
  world.state.rows.set(source.wave.id, rows);
  return rows;
}

/** Строки волны в зоне сотрудника и в регионе фильтра. */
export function visibleRows(
  world: IndexesWorld,
  source: MockIndexWave,
  user: OfficeUser,
  regionId?: string,
): IndexRow[] {
  return rowsOf(world, source).filter(
    (row) => inScope(user, row.regionId) && (regionId === undefined || row.regionId === regionId),
  );
}

export function basketOrder(world: IndexesWorld, basketId: string): number {
  return world.baskets.baskets.findIndex((item) => item.id === basketId);
}

export function requireBasket(world: IndexesWorld, basketId: string): MockBasket {
  const found = basketOf(world, basketId);
  if (!found) throw notFoundError();
  return found;
}
