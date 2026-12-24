import type {
  CompetitorPromosWidget,
  PromoEpisode,
  PromoHistory,
  PromoHistoryQuery,
  PromoSummary,
  SkuPriceHistoryWidget,
  WidgetFilters,
} from "../types";
import { paginate } from "./common";
import { findSku, weekAxis, chainNameOf, type WidgetSources } from "./widgets-refs";
import { episodesOf, skuTimeline, type ChainTimeline } from "./widgets-timeline";

const PERCENT = 100;
const DECIMAL = 10;
const DEFAULT_WEEKS = 12;
const DEFAULT_LIMIT = 10;

const round1 = (value: number) => Math.round(value * DECIMAL) / DECIMAL;
const average = (values: readonly number[]) =>
  values.length === 0
    ? null
    : round1(values.reduce((sum, value) => sum + value, 0) / values.length);

/** Старты акций сети: недели, где акция началась после недели без неё. */
function promoStarts(line: ChainTimeline): number[] {
  const starts: number[] = [];
  let inPromo = false;
  line.cells.forEach((cell, week) => {
    if (!cell) return;
    if (cell.promo && !inPromo) starts.push(week);
    inPromo = cell.promo;
  });
  return starts;
}

function intervalOf(starts: readonly number[]): number | null {
  const gaps = starts.slice(1).map((week, index) => week - (starts[index] ?? week));
  return average(gaps);
}

/** Частота акций: «M из N недель», число акций и средний интервал — по всем и по сетям. */
function summaryOf(
  lines: readonly ChainTimeline[],
  episodes: readonly PromoEpisode[],
): PromoSummary {
  const weeks = lines[0]?.cells.length ?? 0;
  const observed = (week: number) => lines.some((line) => line.cells[week]);
  const promo = (week: number) => lines.some((line) => line.cells[week]?.promo);
  const indices = Array.from({ length: weeks }, (_, week) => week);
  const chains = lines.map((line) => {
    const starts = promoStarts(line);
    return {
      chain: line.chain,
      weeks_observed: line.cells.filter(Boolean).length,
      weeks_with_promo: line.cells.filter((cell) => cell?.promo).length,
      promotions: starts.length,
      average_interval_weeks: intervalOf(starts),
    };
  });
  const intervals = chains.flatMap((chain) =>
    chain.average_interval_weeks === null ? [] : [chain.average_interval_weeks],
  );
  const discounts = episodes.flatMap((episode) =>
    episode.discount_percent === null ? [] : [episode.discount_percent],
  );
  return {
    weeks_observed: indices.filter(observed).length,
    weeks_with_promo: indices.filter(promo).length,
    promotions: chains.reduce((sum, chain) => sum + chain.promotions, 0),
    average_interval_weeks: average(intervals),
    average_discount_percent: average(discounts),
    chains,
  };
}

function lastPrice(values: readonly (number | null)[]): number | null {
  return [...values].reverse().find((value) => value !== null) ?? null;
}

/** «История цены SKU»: средняя цена сети по неделям, первая и последняя цена и изменение. */
export function buildPriceHistory(
  sources: WidgetSources,
  filters: WidgetFilters,
): SkuPriceHistoryWidget {
  const sku = findSku(filters.sku_id ?? "");
  const axis = weekAxis(sources.world, filters.weeks ?? DEFAULT_WEEKS);
  const lines = skuTimeline(sources, sku, axis.length, chainNameOf(sources, filters.chain_id));
  return {
    type: "sku_price_history",
    empty_reason:
      axis.length === 0 ? "no_collections" : lines.length === 0 ? "no_selection_data" : null,
    sku: { id: sku.id, code: sku.code, name: sku.name },
    weeks: axis,
    series: lines.map((line) => {
      const prices = line.cells.map((cell) => cell?.price ?? null);
      const first = prices.find((value) => value !== null) ?? null;
      const last = lastPrice(prices);
      return {
        chain: line.chain,
        prices,
        promo: line.cells.map((cell) => cell?.promo ?? false),
        first_price: first,
        last_price: last,
        change_percent:
          first !== null && last !== null ? round1(((last - first) / first) * PERCENT) : null,
      };
    }),
  };
}

/** «Промо конкурентов по SKU»: сетка «сеть × неделя», частота и последние эпизоды. */
export function buildCompetitorPromos(
  sources: WidgetSources,
  filters: WidgetFilters,
): CompetitorPromosWidget {
  const sku = findSku(filters.sku_id ?? "");
  const axis = weekAxis(sources.world, filters.weeks ?? DEFAULT_WEEKS);
  const lines = skuTimeline(sources, sku, axis.length, chainNameOf(sources, filters.chain_id));
  const episodes = episodesOf(lines, axis);
  return {
    type: "competitor_promos",
    empty_reason:
      axis.length === 0 ? "no_collections" : lines.length === 0 ? "no_selection_data" : null,
    sku: { id: sku.id, code: sku.code, name: sku.name },
    weeks: axis,
    grid: lines.map((line) => ({
      chain: line.chain,
      cells: line.cells.map((cell) => (cell ? (cell.promo ? "promo" : "regular") : "none")),
    })),
    summary: summaryOf(lines, episodes),
    episodes: episodes.slice(0, filters.limit ?? DEFAULT_LIMIT),
    episodes_total: episodes.length,
  };
}

/** `GET /admin/promo-history`: эпизоды с пагинацией и фильтром механики; сводка — по всем эпизодам. */
export function buildPromoHistory(sources: WidgetSources, query: PromoHistoryQuery): PromoHistory {
  const sku = findSku(query.sku_id);
  const axis = weekAxis(sources.world, query.weeks ?? DEFAULT_WEEKS);
  const lines = skuTimeline(sources, sku, axis.length, chainNameOf(sources, query.chain_id));
  const episodes = episodesOf(lines, axis);
  const shown = episodes.filter(
    (episode) => query.promo_type_id === undefined || episode.mechanic?.id === query.promo_type_id,
  );
  const page = paginate(shown, query.page, query.page_size);
  return {
    sku: { id: sku.id, code: sku.code, name: sku.name },
    period: { weeks: axis },
    summary: summaryOf(lines, episodes),
    items: page.items,
    meta: page.meta,
  };
}
