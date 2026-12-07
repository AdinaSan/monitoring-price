import type { Me, Region } from "@/shared/api";
import { ALL_REGIONS } from "@/shared/config/region";

/** Вариант выбора в шапке: «Все регионы» (`region === null`) или конкретный регион. */
export interface RegionOption {
  value: string;
  region: Region | null;
}

/** Что можно выбрать: «Все регионы» — только при `all_regions`, затем регионы из `Me.regions`. */
export function regionOptions(me: Me): RegionOption[] {
  const all: RegionOption[] = me.all_regions ? [{ value: ALL_REGIONS, region: null }] : [];
  return [...all, ...me.regions.map((region) => ({ value: region.id, region }))];
}

/**
 * Первый допустимый кандидат (адрес, затем localStorage); иначе значение по умолчанию:
 * «Все регионы» для суперадмина, первый назначенный регион для остальных.
 */
export function resolveRegion(
  me: Me,
  ...candidates: readonly (string | null | undefined)[]
): string {
  const allowed = regionOptions(me).map((option) => option.value);
  const match = candidates.find((value) => value != null && allowed.includes(value));
  return match ?? allowed[0] ?? ALL_REGIONS;
}
