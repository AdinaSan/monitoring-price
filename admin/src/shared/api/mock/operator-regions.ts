import type { Operator, Region } from "../types";
import { requireUser, type MockContext } from "./context";
import { foreignRegionError, inScope } from "./operators-helpers";
import { MOCK_REGIONS } from "./seed";
import { validationError } from "./staff-validation";

/**
 * Регионы оператора из запроса — как на бэкенде: пусто или неизвестный регион — 422; чужие
 * регионы менеджер не добавляет и не убирает, «Все регионы» даёт только тот, кто видит все (403).
 */
export function resolveMockRegions(
  ctx: MockContext,
  request: { region_ids?: string[]; all_regions?: boolean },
  current: Pick<Operator, "regions" | "all_regions"> = { regions: [], all_regions: false },
): Pick<Operator, "regions" | "all_regions"> {
  const allRegions = request.all_regions ?? current.all_regions;
  if (allRegions) {
    if (
      !requireUser(ctx).user.all_regions &&
      !MOCK_REGIONS.every((region) => inScope(ctx, region))
    ) {
      throw foreignRegionError();
    }
    return { regions: [...MOCK_REGIONS], all_regions: true };
  }
  const ids = request.region_ids ?? current.regions.map((region) => region.id);
  const regions = MOCK_REGIONS.filter((region) => ids.includes(region.id));
  if (regions.length === 0 || regions.length !== ids.length) {
    throw validationError([{ path: "region_ids", code: "invalid", message: "invalid" }]);
  }
  const has = (list: readonly Region[], id: string) => list.some((region) => region.id === id);
  const changed = [
    ...regions.filter((region) => !has(current.regions, region.id)),
    ...current.regions.filter((region) => !has(regions, region.id)),
  ];
  if (changed.some((region) => !inScope(ctx, region))) throw foreignRegionError();
  return { regions, all_regions: false };
}
