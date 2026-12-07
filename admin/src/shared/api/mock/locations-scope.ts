import { requireUser, type MockContext } from "./context";
import { forbiddenError } from "./errors";
import { findCity, type LocationState } from "./locations-state";

/** Регионы, которые видит текущий сотрудник; `null` — все (суперадмин). */
export function visibleRegionIds(ctx: MockContext): readonly string[] | null {
  const { user } = requireUser(ctx);
  return user.all_regions ? null : user.regions.map((region) => region.id);
}

/** Чужой регион в фильтре — 403, как на бэкенде. */
export function assertRegionAllowed(ctx: MockContext, regionId: string | undefined): void {
  const scope = visibleRegionIds(ctx);
  if (regionId && scope && !scope.includes(regionId)) throw forbiddenError(["settings.manage"]);
}

/** Предикат «город в зоне видимости». */
export function cityVisible(ctx: MockContext, state: LocationState): (cityId: string) => boolean {
  const scope = visibleRegionIds(ctx);
  return (cityId) => {
    if (!scope) return true;
    const city = findCity(state, cityId);
    return city !== undefined && scope.includes(city.regionId);
  };
}
