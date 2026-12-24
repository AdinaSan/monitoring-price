import type { OfficeUser, WaveWeek, WidgetData, WidgetFilters } from "../types";
import type { MockContext } from "./context";
import {
  inScope,
  regionNotAllowed,
  requireAccess,
  selectWeek,
  toWaveWeek,
  visibleTasks,
  wavesOfWeek,
} from "./monitoring-scope";
import type { MockRow, MockTask, MockWave } from "./monitoring-types";
import { hashOf, type WidgetSources } from "./widgets-refs";

const PERCENT = 100;
const DECIMAL = 10;
const SYNTHETIC_PROMO_EVERY = 6;

export interface WaveScope {
  wave: WaveWeek | null;
  waves: MockWave[];
  tasks: MockTask[];
  user: OfficeUser;
}

/** Сотрудник с `dashboard.view`; регион фильтра вне своих — 403 `region_not_allowed`. */
export function widgetUser(ctx: MockContext, regionId: string | undefined): OfficeUser {
  const user = requireAccess(ctx, "dashboard.view");
  if (regionId !== undefined && !inScope(user, regionId)) throw regionNotAllowed();
  return user;
}

/**
 * Охват волновых виджетов: неделя самой поздней видимой волны (или заданная), регион, корзина;
 * `wave_id` — одна волна. Видимых волн нет — `wave = null` и пустые задания.
 */
export function waveScope(
  ctx: MockContext,
  sources: WidgetSources,
  filters: WidgetFilters,
): WaveScope {
  const user = widgetUser(ctx, filters.region_id);
  const basketWaves = new Set(
    sources.world.waves
      .filter((wave) => filters.basket_id === undefined || wave.basket.id === filters.basket_id)
      .map((wave) => wave.id),
  );
  const visible = visibleTasks(sources.world, user, filters.region_id).filter((task) =>
    basketWaves.has(task.waveId),
  );
  const key = selectWeek(sources.world, visible, filters);
  if (!key) return { wave: null, waves: [], tasks: [], user };
  const waves = wavesOfWeek(sources.world, visible, key).filter(
    (wave) => filters.wave_id === undefined || wave.id === filters.wave_id,
  );
  const ids = new Set(waves.map((wave) => wave.id));
  return {
    wave: toWaveWeek(key, waves),
    waves,
    tasks: visible.filter((task) => ids.has(task.waveId)),
    user,
  };
}

/** Какой сбор описывает элемент виджета: id и срок. */
export const waveEntry = (wave: MockWave) => ({
  wave_id: wave.id,
  starts_at: new Date(wave.startsAt).toISOString(),
  ends_at: new Date(wave.endsAt).toISOString(),
});

export const percent = (part: number, total: number): number | null =>
  total === 0 ? null : Math.round((part / total) * PERCENT * DECIMAL) / DECIMAL;

export const round1 = (value: number) => Math.round(value * DECIMAL) / DECIMAL;

/** Строка с ценой, отмеченная оператором. */
export const isPriced = (row: MockRow): row is MockRow & { shelfPrice: number } =>
  row.shelfPrice !== null;

/** Акция в строке: отмеченная или «каждая шестая» — в сиде мира акций мало. */
export const isPromoRow = (row: MockRow) =>
  row.isPromo || (row.shelfPrice !== null && hashOf(row.id) % SYNTHETIC_PROMO_EVERY === 0);

export function averageOf(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

type EmptyReason = NonNullable<WidgetData["empty_reason"]>;

/** Причина пустого ценового виджета, как у бэкенда: нет сборов, нет цен или нет выбранного. */
export function emptyReason(scope: WaveScope, hasData: boolean): EmptyReason | null {
  if (hasData) return null;
  if (scope.waves.length === 0) return "no_collections";
  const priced = scope.tasks.some((task) => task.rows.some(isPriced));
  return priced ? "no_selection_data" : "no_prices";
}

/** Причина там, где цены ни при чём: нет сборов или `otherwise`. */
export function emptyUnless(
  scope: WaveScope,
  hasData: boolean,
  otherwise: EmptyReason,
): EmptyReason | null {
  if (hasData) return null;
  return scope.waves.length === 0 ? "no_collections" : otherwise;
}
