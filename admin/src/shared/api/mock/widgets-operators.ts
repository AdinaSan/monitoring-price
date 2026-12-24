import type {
  InputQualityWidget,
  OperatorRatingWidget,
  OperatorVisitsWidget,
  WidgetFilters,
} from "../types";
import type { MockContext } from "./context";
import type { MockPersonRef, MockRow, MockTask } from "./monitoring-types";
import { MOCK_REGIONS } from "./seed";
import { chainRef, hashOf, type WidgetSources } from "./widgets-refs";
import { emptyUnless, percent, waveScope } from "./widgets-scope";

const DEFAULT_LIMIT = 10;
const MINUTE_MS = 60_000;
/** Время на маркет сверх промежутка между первой и последней отметкой (дорога, фото полки). */
const VISIT_EXTRA_MINUTES = 12;
const CORRECTED_EVERY = 9;

/** Визит: взятый оператором маркет; длительность — от первой до последней отметки. */
function visitMinutes(task: MockTask): number {
  const stamps = task.rows.flatMap((row) => (row.enteredAt ? [Date.parse(row.enteredAt)] : []));
  if (stamps.length === 0) return 0;
  return Math.round((Math.max(...stamps) - Math.min(...stamps)) / MINUTE_MS) + VISIT_EXTRA_MINUTES;
}

const visited = (task: MockTask) => task.rows.some((row) => row.enteredBy !== null);
const isReturned = (row: MockRow) => row.status === "rework";
const isCorrected = (row: MockRow) =>
  row.status === "office_checked" && hashOf(row.id) % CORRECTED_EVERY === 0;

interface OperatorTally {
  operator: MockPersonRef;
  rows: MockRow[];
  tasks: MockTask[];
}

function tallies(tasks: readonly MockTask[]): OperatorTally[] {
  const map = new Map<string, OperatorTally>();
  for (const task of tasks) {
    for (const row of task.rows) {
      if (!row.enteredBy) continue;
      const entry = map.get(row.enteredBy.id) ?? { operator: row.enteredBy, rows: [], tasks: [] };
      entry.rows.push(row);
      if (!entry.tasks.includes(task)) entry.tasks.push(task);
      map.set(row.enteredBy.id, entry);
    }
  }
  return [...map.values()];
}

function quality(rows: readonly MockRow[]) {
  const warnings = rows.filter((row) => row.warnings.length > 0).length;
  const returned = rows.filter(isReturned).length;
  const corrected = rows.filter(isCorrected).length;
  return {
    rows: rows.length,
    with_warnings: warnings,
    returned,
    corrected,
    errors: returned + corrected,
    warning_percent: percent(warnings, rows.length),
    error_percent: percent(returned + corrected, rows.length),
  };
}

const byName = (a: { operator: MockPersonRef }, b: { operator: MockPersonRef }) =>
  a.operator.full_name.localeCompare(b.operator.full_name, "ru");

/** «Рейтинг операторов»: строки, маркеты, минут на визит и доля предупреждений и ошибок. */
export function buildOperatorRating(
  ctx: MockContext,
  sources: WidgetSources,
  filters: WidgetFilters,
): OperatorRatingWidget {
  const scope = waveScope(ctx, sources, filters);
  const sort = filters.sort ?? "rows";
  const operators = tallies(scope.tasks).map((entry) => {
    const minutes = entry.tasks.map(visitMinutes).filter((value) => value > 0);
    const stats = quality(entry.rows);
    return {
      operator: entry.operator,
      rows: entry.rows.length,
      stores: new Set(entry.tasks.map((task) => task.store.id)).size,
      visits: entry.tasks.length,
      average_visit_minutes:
        minutes.length === 0
          ? null
          : Math.round(minutes.reduce((sum, value) => sum + value, 0) / minutes.length),
      warning_percent: stats.warning_percent,
      error_percent: stats.error_percent,
    };
  });
  const key = {
    rows: (item: (typeof operators)[number]) => -item.rows,
    stores: (item: (typeof operators)[number]) => -item.stores,
    speed: (item: (typeof operators)[number]) => item.average_visit_minutes ?? Infinity,
    quality: (item: (typeof operators)[number]) => item.error_percent ?? Infinity,
  }[sort];
  return {
    type: "operator_rating",
    empty_reason: emptyUnless(scope, operators.length > 0, "no_visits"),
    wave: scope.wave,
    sort,
    operators: operators
      .sort((a, b) => key(a) - key(b) || byName(a, b))
      .slice(0, filters.limit ?? DEFAULT_LIMIT),
  };
}

/** «Где собирали»: визиты по регионам и маркетам (самые посещаемые первыми). */
export function buildOperatorVisits(
  ctx: MockContext,
  sources: WidgetSources,
  filters: WidgetFilters,
): OperatorVisitsWidget {
  const scope = waveScope(ctx, sources, filters);
  const tasks = scope.tasks.filter(visited);
  const storeIds = [...new Set(tasks.map((task) => task.store.id))];
  const stores = storeIds.map((id) => {
    const own = tasks.filter((task) => task.store.id === id);
    const first = own[0];
    const operators = new Set(
      own.flatMap((task) => task.rows.flatMap((row) => (row.enteredBy ? [row.enteredBy.id] : []))),
    );
    return {
      store: { id, name: first?.store.name ?? "" },
      chain: chainRef(sources, first?.store.chain_name ?? "", first?.store.kind ?? "chain"),
      region_id: first?.regionId ?? "",
      operators: operators.size,
      visits: own.length,
      minutes: own.reduce((sum, task) => sum + visitMinutes(task), 0),
    };
  });
  const regionIds = [...new Set(tasks.map((task) => task.regionId))];
  return {
    type: "operator_visits",
    empty_reason: emptyUnless(scope, tasks.length > 0, "no_visits"),
    wave: scope.wave,
    total_visits: tasks.length,
    regions: regionIds.flatMap((id) => {
      const region = MOCK_REGIONS.find((item) => item.id === id);
      const own = stores.filter((store) => store.region_id === id);
      return region
        ? [
            {
              region,
              stores: own.length,
              visits: own.reduce((sum, store) => sum + store.visits, 0),
              minutes: own.reduce((sum, store) => sum + store.minutes, 0),
            },
          ]
        : [];
    }),
    stores: stores
      .sort((a, b) => b.visits - a.visits || b.minutes - a.minutes)
      .slice(0, filters.limit ?? DEFAULT_LIMIT),
  };
}

/** «Качество ввода»: предупреждения, возвраты на доработку и правки офиса по операторам. */
export function buildInputQuality(
  ctx: MockContext,
  sources: WidgetSources,
  filters: WidgetFilters,
): InputQualityWidget {
  const scope = waveScope(ctx, sources, filters);
  const entries = tallies(scope.tasks);
  return {
    type: "input_quality",
    empty_reason: emptyUnless(scope, entries.length > 0, "no_prices"),
    wave: scope.wave,
    total: quality(entries.flatMap((entry) => entry.rows)),
    operators: entries
      .map((entry) => ({ operator: entry.operator, ...quality(entry.rows) }))
      .sort((a, b) => (b.error_percent ?? 0) - (a.error_percent ?? 0) || byName(a, b))
      .slice(0, filters.limit ?? DEFAULT_LIMIT),
  };
}
