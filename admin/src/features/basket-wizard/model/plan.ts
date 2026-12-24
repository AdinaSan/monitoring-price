import type { Competitor, Operator, OurStore, Region } from "@/shared/api";
import { regionsOf, type PlaceGroup, type PlaceLine } from "./places";
import type { WizardState } from "./wizard-state";

/** Справочники, из которых выбирают в мастере. */
export interface Directory {
  groups: readonly PlaceGroup[];
  /** Конкуренты без маркетов: видны в шаге «Где» с подсказкой, выбрать их нельзя. */
  withoutStores: readonly Competitor[];
  ourStores: readonly OurStore[];
  operators: readonly Operator[];
}

export interface AnchorRegion {
  region: Region;
  stores: readonly OurStore[];
  /** Выбранный магазин; `null` — не выбран или его больше нет в регионе. */
  chosen: OurStore | null;
}

/** Выбранное в мастере, сопоставленное со справочниками: устаревшие отметки отброшены. */
export interface Plan {
  lines: readonly PlaceLine[];
  /** Конкуренты, у которых отмечена хотя бы одна строка. */
  groups: readonly PlaceGroup[];
  regions: readonly Region[];
  /** Регионы, где нужен опорный магазин: отмечены маркеты сетей (у базаров свой парный магазин). */
  anchors: readonly AnchorRegion[];
  /** Операторы выбранных регионов и сколько маркетов достанется каждому. */
  operators: readonly { operator: Operator; places: number }[];
  hiddenOperators: number;
  chosenOperators: readonly Operator[];
  /** Регионы, где никто из выбранных операторов не работает. */
  regionsWithoutOperator: readonly Region[];
}

export const worksIn = (operator: Operator, regionId: string): boolean =>
  operator.all_regions || operator.regions.some((region) => region.id === regionId);

export function planOf(state: WizardState, { groups, ourStores, operators }: Directory): Plan {
  const keys = new Set(state.placeKeys);
  const chosenOf = (group: PlaceGroup) => group.lines.filter((line) => keys.has(line.key));
  const chosenGroups = groups.filter((group) => chosenOf(group).length > 0);
  const lines = chosenGroups.flatMap(chosenOf);
  const regions = regionsOf(lines);
  const chainLines = chosenGroups
    .filter((group) => group.competitor.kind === "chain")
    .flatMap(chosenOf);
  const fitting = operators
    .map((operator) => ({
      operator,
      places: lines.filter((line) => worksIn(operator, line.region.id)).length,
    }))
    .filter((item) => item.places > 0);
  const chosenOperators = fitting
    .map((item) => item.operator)
    .filter((operator) => state.operatorIds.includes(operator.id));
  return {
    lines,
    groups: chosenGroups,
    regions,
    anchors: regionsOf(chainLines).map((region) => {
      const stores = ourStores.filter((store) => store.region_id === region.id);
      const chosen = stores.find((store) => store.id === state.regionStores[region.id]) ?? null;
      return { region, stores, chosen };
    }),
    operators: fitting,
    hiddenOperators: operators.length - fitting.length,
    chosenOperators,
    regionsWithoutOperator: regions.filter(
      (region) => !chosenOperators.some((operator) => worksIn(operator, region.id)),
    ),
  };
}
