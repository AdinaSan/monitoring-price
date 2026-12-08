import type { AnalyticsChain, AnalyticsWeek, PromoEpisode } from "../types";
import { seedPromoTypes } from "./promo-types-seed";
import { MOCK_REGIONS } from "./seed";
import {
  chainRef,
  hashOf,
  randomFrom,
  type MockWidgetSku,
  type WidgetSources,
} from "./widgets-refs";

const PRICE_ROUNDING = 100;
const PERCENT = 100;
const DECIMAL = 10;
const MISSING_CHANCE = 0.08;
const TREND_MIN = 0.002;
const TREND_SPREAD = 0.008;
const CHAIN_PRICE_STEP = 0.04;
const PROMO_PERIOD_MIN = 4;
const PROMO_PERIOD_SPREAD = 3;
const DISCOUNT_MIN = 0.12;
const DISCOUNT_SPREAD = 0.18;
const HALF = 2;
const PROMO_DAYS_AFTER = 6;
const DAY_MS = 86_400_000;

/** Конкуренты рядов мока: сети и базар (на базаре акций не бывает). */
const COMPETITORS: readonly [string, AnalyticsChain["kind"]][] = [
  ["Сеть Б", "chain"],
  ["Makro", "chain"],
  ["Havas", "chain"],
  ["Базар", "bazaar"],
];

/** Механики эпизодов: скидка %, цена по карте, 1+1 (из сида типов промо). */
const MECHANICS = seedPromoTypes().filter((type) =>
  ["discount_percent", "card_price", "one_plus_one"].includes(type.code),
);

export interface Observation {
  price: number;
  regular: number;
  promo: boolean;
  mechanic: number | null;
}

export interface ChainTimeline {
  chain: AnalyticsChain;
  cells: (Observation | null)[];
}

const round = (value: number) => Math.round(value / PRICE_ROUNDING) * PRICE_ROUNDING;

/** Наблюдения SKU по неделям в каждой сети: тренд цены, пропуски и акции по циклу сети. */
export function skuTimeline(
  sources: WidgetSources,
  sku: MockWidgetSku,
  weeks: number,
  chainName: string | null,
): ChainTimeline[] {
  return COMPETITORS.filter(([name]) => chainName === null || name === chainName).map(
    ([name, kind], chainIndex) => {
      const random = randomFrom(hashOf(`${sku.id}:${name}`));
      const base = sku.basePrice * (1 + (chainIndex - 1) * CHAIN_PRICE_STEP);
      const trend = TREND_MIN + random() * TREND_SPREAD;
      const period = PROMO_PERIOD_MIN + Math.floor(random() * PROMO_PERIOD_SPREAD);
      const offset = Math.floor(random() * period);
      const discount = DISCOUNT_MIN + random() * DISCOUNT_SPREAD;
      const cells = Array.from({ length: weeks }, (_, week): Observation | null => {
        if (random() < MISSING_CHANCE) return null;
        const regular = round(base * (1 + trend * week));
        const cycle = (week + offset) % period;
        const promo = kind === "chain" && cycle < (chainIndex % HALF) + 1;
        const mechanic = promo ? Math.floor((week + offset) / period) % MECHANICS.length : null;
        const unit = mechanic !== null && MECHANICS[mechanic]?.code === "one_plus_one";
        const price = promo ? round(unit ? regular / HALF : regular * (1 - discount)) : regular;
        return { price, regular, promo, mechanic };
      });
      return { chain: chainRef(sources, name, kind), cells };
    },
  );
}

const discountOf = (cell: Observation) =>
  Math.round((1 - cell.price / cell.regular) * PERCENT * DECIMAL) / DECIMAL;

interface Run {
  start: number;
  last: number;
  count: number;
}

/** Подряд идущие наблюдения с акцией одной механики; пропуск недели серию не прерывает. */
function runsOf(cells: readonly (Observation | null)[]): Run[] {
  const runs: Run[] = [];
  let open: Run | null = null;
  for (const [week, cell] of cells.entries()) {
    if (!cell) continue;
    const previous = open ? cells[open.last] : null;
    if (open && (!cell.promo || previous?.mechanic !== cell.mechanic)) {
      runs.push(open);
      open = null;
    }
    if (!cell.promo) continue;
    if (open) {
      open.last = week;
      open.count += 1;
    } else {
      open = { start: week, last: week, count: 1 };
    }
  }
  if (open) runs.push(open);
  return runs;
}

function mechanicRef(index: number | null): PromoEpisode["mechanic"] {
  const mechanic = index === null ? undefined : MECHANICS[index];
  if (!mechanic) return null;
  const { id, code, name_ru: ru, name_uz: uz, name_en: en } = mechanic;
  return { id, code, name_ru: ru, name_uz: uz, name_en: en };
}

/** Эпизоды акций всех сетей, последние первыми; серия до последней недели — «идёт». */
export function episodesOf(lines: readonly ChainTimeline[], axis: readonly AnalyticsWeek[]) {
  const region = MOCK_REGIONS[0];
  const episodes = lines.flatMap((line) =>
    runsOf(line.cells).flatMap((run): PromoEpisode[] => {
      const cell = line.cells[run.last];
      const first = axis[run.start];
      const end = axis[run.last];
      if (!cell || !first || !end) return [];
      const ongoing = run.last === line.cells.length - 1;
      const until = Date.parse(end.starts_at) + PROMO_DAYS_AFTER * DAY_MS;
      return [
        {
          chain: line.chain,
          store: { id: line.chain.id, name: `${line.chain.name} · ${region?.name_ru ?? ""}` },
          region_id: region?.id ?? "",
          mechanic: mechanicRef(cell.mechanic),
          note: null,
          first_week: first,
          last_week: end,
          waves_count: run.count,
          promo_until: ongoing ? new Date(until).toISOString().slice(0, 10) : null,
          ongoing,
          promo_price: cell.price,
          regular_price: cell.regular,
          discount_percent: discountOf(cell),
        },
      ];
    }),
  );
  return episodes.sort(
    (a, b) => Date.parse(b.last_week.starts_at) - Date.parse(a.last_week.starts_at),
  );
}
