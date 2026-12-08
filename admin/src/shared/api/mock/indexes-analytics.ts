import type { AdminApi } from "../admin-api";
import type { MarketMedianItem, PiToMedian } from "../types";
import { matchesText, paginate } from "./common";
import { coverage, contributionsOf, groupBy, median, usable, type CalcMode } from "./indexes-calc";
import type { IndexRow } from "./indexes-state";
import { PI_FORMULA } from "./indexes";
import { findWave, modeOf, requireIndexes, visibleRows, type IndexesWorld } from "./indexes-world";
import { permissionsOf } from "./permissions";
import { requireAccess } from "./monitoring-scope";

type AnalyticsHandlers = Pick<
  AdminApi,
  "getIndexContributions" | "getMarketMedian" | "recalculatePi"
>;

const DEFAULT_CONTRIBUTIONS = 20;
/** Медиана считается, если товар найден хотя бы у 3 конкурентов (базары входят). */
const MEDIAN_MIN_COMPETITORS = 3;
const MEDIAN_METRICS = {
  market_median: {
    formula: "IF(COUNT(found) >= 3, MEDIAN(competitor_price, found), NA())",
    version: 1,
  },
  pi_median: {
    formula:
      "SUM(our_price * sales_qty, market_median > 0) / SUM(market_median * sales_qty, market_median > 0)",
    version: 1,
  },
};

/** Рынок по SKU в регионе: медиана (от 3 конкурентов), мин., макс. и отклонение нашей цены. */
function medianItem(rows: readonly IndexRow[], mode: CalcMode): MarketMedianItem | null {
  const first = rows[0];
  if (!first) return null;
  const prices = rows.filter((row) => usable(row, mode)).map((row) => row.competitorPrice ?? 0);
  const value = prices.length >= MEDIAN_MIN_COMPETITORS ? median(prices) : null;
  return {
    sku: first.item.sku,
    region_id: first.regionId,
    category_id: first.item.categoryId,
    km_number: first.item.km,
    our_price: first.ourPrice,
    median: value,
    min_price: prices.length > 0 ? Math.min(...prices) : null,
    max_price: prices.length > 0 ? Math.max(...prices) : null,
    deviation_from_median: value ? first.ourPrice / value - 1 : null,
    competitors_found: prices.length,
    competitors_total: rows.length,
  };
}

/** PI к медиане = Σ(наша × Q) / Σ(медиана × Q) по SKU с медианой. */
function piToMedian(
  items: readonly MarketMedianItem[],
  volumes: ReadonlyMap<string, number>,
  regionId: string | null,
): PiToMedian {
  let ours = 0;
  let market = 0;
  const withMedian = items.filter((item) => item.median !== null);
  for (const item of withMedian) {
    const volume = volumes.get(item.sku.id) ?? 0;
    ours += (item.our_price ?? 0) * volume;
    market += (item.median ?? 0) * volume;
  }
  return {
    region_id: regionId,
    value: market > 0 ? ours / market : null,
    skus_with_median: withMedian.length,
    skus_total: items.length,
  };
}

/** Аналитика индексов: вклад SKU, медиана рынка, пересчёт официального PI. */
export function createIndexAnalyticsHandlers(world: IndexesWorld): AnalyticsHandlers {
  const { ctx } = world;
  return {
    getIndexContributions: async (query) => {
      await ctx.pause();
      const user = requireIndexes(world, query.region_id);
      const mode = modeOf(query.official, query.exact_only);
      const source = findWave(world, user, query.wave_id);
      const rows = visibleRows(world, source, user, query.region_id).filter(
        (row) => query.chain_id === undefined || row.chainId === query.chain_id,
      );
      const withVolume = permissionsOf(user.role).includes("purchase_price.view");
      const items = contributionsOf(rows, mode, withVolume)
        .sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution))
        .slice(0, query.limit ?? DEFAULT_CONTRIBUTIONS);
      const chains = [...groupBy(rows, (row) => row.chainId).entries()].map(
        ([chainId, chainRows]) => ({ chain_id: chainId, ...coverage(chainRows, mode) }),
      );
      return {
        wave: source.wave,
        chain_id: query.chain_id ?? null,
        official: mode.official,
        exact_only: mode.exactOnly,
        region_id: query.region_id ?? null,
        ...PI_FORMULA,
        chains,
        items,
      };
    },
    getMarketMedian: async (query) => {
      await ctx.pause();
      const user = requireIndexes(world, query.region_id);
      const mode = modeOf(query.official, query.exact_only);
      const source = findWave(world, user, query.wave_id);
      const rows = visibleRows(world, source, user, query.region_id).filter(
        (row) =>
          (query.category_id === undefined || row.item.categoryId === query.category_id) &&
          (query.km_number === undefined || row.item.km === query.km_number) &&
          matchesText(query.search, row.item.sku.code, row.item.sku.name),
      );
      const volumes = new Map(rows.map((row) => [row.item.sku.id, row.item.volume]));
      const all = [...groupBy(rows, (row) => `${row.regionId}|${row.item.sku.id}`).values()]
        .flatMap((group) => {
          const item = medianItem(group, mode);
          return item ? [item] : [];
        })
        .sort(
          (a, b) => a.sku.code.localeCompare(b.sku.code) || a.region_id.localeCompare(b.region_id),
        );
      const regions = [...groupBy(all, (item) => item.region_id).entries()].map(([id, items]) =>
        piToMedian(items, volumes, id),
      );
      const shown =
        query.only_with_median === "true" ? all.filter((item) => item.median !== null) : all;
      return {
        wave: source.wave,
        official: mode.official,
        exact_only: mode.exactOnly,
        region_id: query.region_id ?? null,
        metrics: MEDIAN_METRICS,
        pi_to_median: [...regions, piToMedian(all, volumes, null)],
        ...paginate(shown, query.page, query.page_size),
      };
    },
    recalculatePi: async (waveId) => {
      await ctx.pause();
      const user = requireAccess(ctx, "review.approve");
      const source = findWave(world, user, waveId);
      const rows = visibleRows(world, source, user);
      const chains = new Set(rows.map((row) => row.chainId)).size;
      const regions = new Set(rows.map((row) => row.regionId)).size;
      return { snapshots: chains * (regions + 1) };
    },
  };
}
