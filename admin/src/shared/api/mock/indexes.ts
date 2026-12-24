import type { AdminApi } from "../admin-api";
import type {
  BasketIndexAwaiting,
  BasketIndexItem,
  IndexItem,
  IndexSlice,
  TrendItem,
  TrendPoint,
} from "../types";
import { coverage, groupBy, pendingCount, priceCompare } from "./indexes-calc";
import type { IndexRow, MockIndexWave } from "./indexes-state";
import {
  basketOrder,
  findWave,
  modeOf,
  requireBasket,
  requireIndexes,
  visibleRows,
  visibleWaves,
  type IndexesWorld,
} from "./indexes-world";
import { representWeek } from "./indexes-week";
import { byWeekDesc } from "./iso-week";

type IndexHandlers = Pick<
  AdminApi,
  "getBasketIndexes" | "getIndexReport" | "getCategoryReport" | "getIndexTrend"
>;

/** Формула метрики `pi` из «Метрик и формул» (по умолчанию). */
export const PI_FORMULA = {
  formula: "SUM(our_price * sales_qty, found) / SUM(competitor_price * sales_qty, found)",
  formula_version: 1,
} as const;

const DEFAULT_TREND_LIMIT = 12;
const weekKey = (source: MockIndexWave) => `${source.wave.iso_year}-${source.wave.number}`;

/** Ключ строки в разрезе: сеть + регион / категория / КМ. */
function sliceKey(slice: IndexSlice, row: IndexRow): string {
  switch (slice) {
    case "chain":
      return row.chainId;
    case "chain_region":
      return `${row.chainId}|${row.regionId}`;
    case "chain_category":
      return `${row.chainId}|${row.item.categoryId ?? ""}`;
    case "chain_km":
      return `${row.chainId}|${String(row.item.km ?? "")}`;
  }
}

function sliceItem(
  slice: IndexSlice,
  first: IndexRow,
): Omit<IndexItem, keyof ReturnType<typeof coverage>> {
  return {
    chain_id: first.chainId,
    region_id: slice === "chain_region" ? first.regionId : null,
    category_id: slice === "chain_category" ? first.item.categoryId : null,
    km_number: slice === "chain_km" ? first.item.km : null,
  };
}

/** Индексы: по корзинам недели, разрезы волны, отчёт по категориям и КМ, тренд. */
export function createIndexHandlers(world: IndexesWorld): IndexHandlers {
  const { ctx } = world;
  return {
    getBasketIndexes: async (query) => {
      await ctx.pause();
      const user = requireIndexes(world, query.region_id);
      const mode = modeOf(query.official, query.exact_only);
      const visible = visibleWaves(world, user, query.region_id);
      const latest = [...visible]
        .map((item) => ({ isoYear: item.wave.iso_year, number: item.wave.number }))
        .sort(byWeekDesc)[0];
      const week =
        query.iso_year !== undefined && query.number !== undefined
          ? { isoYear: query.iso_year, number: query.number }
          : latest;
      const waves = week
        ? visible
            .filter(
              (item) => item.wave.iso_year === week.isoYear && item.wave.number === week.number,
            )
            .sort(
              (a, b) => basketOrder(world, a.wave.basket_id) - basketOrder(world, b.wave.basket_id),
            )
        : [];
      const byBasket = groupBy(waves, (item) => item.wave.basket_id);
      const shownIds: string[] = [];
      const awaiting: BasketIndexAwaiting[] = [];
      const items = [...byBasket.entries()].flatMap(([basketId, basketWaves]) => {
        const {
          rows: weekRows,
          shown,
          waves: used,
        } = representWeek(basketWaves, mode, (item) =>
          visibleRows(world, item, user, query.region_id),
        );
        shownIds.push(...used.map((item) => item.wave.id));
        // Официальный PI видит только утверждённые маркеты: сеть без них — в `awaiting_approval`.
        const rows = mode.official ? weekRows.filter((row) => row.approved) : weekRows;
        const counted = new Set(rows.map((row) => row.chainId));
        for (const [chainId, chainRows] of groupBy(weekRows, (row) => row.chainId)) {
          if (counted.has(chainId)) continue;
          const markets = new Set(chainRows.map((row) => row.regionId)).size;
          awaiting.push({ basket_id: basketId, chain_id: chainId, markets });
        }
        return [...groupBy(rows, (row) => row.chainId).entries()].map(
          ([chainId, chainRows]): BasketIndexItem => ({
            basket_id: basketId,
            chain_id: chainId,
            wave_id: shown?.wave.id ?? null,
            starts_at: shown?.wave.starts_at ?? null,
            ends_at: shown?.wave.ends_at ?? null,
            ...coverage(chainRows, mode),
          }),
        );
      });
      return {
        iso_year: waves.length > 0 && week ? week.isoYear : null,
        number: waves.length > 0 && week ? week.number : null,
        official: mode.official,
        exact_only: mode.exactOnly,
        region_id: query.region_id ?? null,
        ...PI_FORMULA,
        waves: waves.map((item) => item.wave),
        shown_wave_ids: shownIds,
        items,
        awaiting_approval: awaiting,
      };
    },
    getIndexReport: async (query) => {
      await ctx.pause();
      const user = requireIndexes(world, query.region_id);
      const mode = modeOf(query.official, query.exact_only);
      const slice = query.slice ?? "chain";
      const source = findWave(world, user, query.wave_id);
      const rows = visibleRows(world, source, user, query.region_id);
      const items = [...groupBy(rows, (row) => sliceKey(slice, row)).values()].flatMap((group) =>
        group[0] ? [{ ...sliceItem(slice, group[0]), ...coverage(group, mode) }] : [],
      );
      return {
        wave: source.wave,
        slice,
        official: mode.official,
        exact_only: mode.exactOnly,
        region_id: query.region_id ?? null,
        ...PI_FORMULA,
        pending_check: pendingCount(rows, mode),
        items,
      };
    },
    getCategoryReport: async (query) => {
      await ctx.pause();
      const user = requireIndexes(world, query.region_id);
      const mode = modeOf(query.official, query.exact_only);
      const by = query.by ?? "category";
      const source = findWave(world, user, query.wave_id);
      const rows = visibleRows(world, source, user, query.region_id);
      const slice = by === "km" ? "chain_km" : "chain_category";
      const items = [...groupBy(rows, (row) => sliceKey(slice, row)).values()].flatMap((group) => {
        const first = group[0];
        if (!first) return [];
        return [
          {
            category_id: by === "category" ? first.item.categoryId : null,
            km_number: by === "km" ? first.item.km : null,
            chain_id: first.chainId,
            ...coverage(group, mode),
            ...priceCompare(group, mode),
          },
        ];
      });
      return {
        wave: source.wave,
        by,
        official: mode.official,
        exact_only: mode.exactOnly,
        region_id: query.region_id ?? null,
        ...PI_FORMULA,
        items,
      };
    },
    getIndexTrend: async (query) => {
      await ctx.pause();
      const user = requireIndexes(world, query.region_id);
      requireBasket(world, query.basket_id);
      const mode = modeOf(query.official, query.exact_only);
      const limit = query.limit ?? DEFAULT_TREND_LIMIT;
      const waves = visibleWaves(world, user, query.region_id).filter(
        (item) => item.wave.basket_id === query.basket_id,
      );
      const weeks = [...groupBy(waves, weekKey).values()]
        .sort((a, b) => {
          const [left, right] = [a[0]?.wave, b[0]?.wave];
          return (
            (left?.iso_year ?? 0) - (right?.iso_year ?? 0) ||
            (left?.number ?? 0) - (right?.number ?? 0)
          );
        })
        .slice(-limit);
      const points: TrendPoint[] = [];
      const items: TrendItem[] = [];
      for (const weekWaves of weeks) {
        const week = representWeek(weekWaves, mode, (item) =>
          visibleRows(world, item, user, query.region_id),
        );
        const first = week.shown ?? week.waves[0];
        if (!first) continue;
        points.push({
          iso_year: first.wave.iso_year,
          number: first.wave.number,
          starts_at: first.wave.starts_at,
          source: first.wave.source,
          wave_ids: week.waves.map((item) => item.wave.id),
        });
        const rows = week.rows.filter(
          (row) => query.chain_id === undefined || row.chainId === query.chain_id,
        );
        for (const [chainId, chainRows] of groupBy(rows, (row) => row.chainId)) {
          items.push({
            iso_year: first.wave.iso_year,
            number: first.wave.number,
            chain_id: chainId,
            ...coverage(chainRows, mode),
          });
        }
      }
      return {
        basket_id: query.basket_id,
        chain_id: query.chain_id ?? null,
        official: mode.official,
        exact_only: mode.exactOnly,
        region_id: query.region_id ?? null,
        ...PI_FORMULA,
        points,
        items,
      };
    },
  };
}
