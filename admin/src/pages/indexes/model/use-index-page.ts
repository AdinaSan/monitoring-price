import { useSearchParams } from "react-router";
import { indexFlags, useBasketIndexes } from "@/entities/price-index";
import { useRegion } from "@/entities/region";
import type { IndexWave } from "@/shared/api";
import { parseWeek, readParams, writeParams, type IndexParams, type WeekKey } from "./index-params";
import { useIndexWeeks } from "./use-index-weeks";

/** Волна корзины недели: у загруженных из Excel их несколько (по регионам) — берём регион фильтра или первую. */
export function pickWave(
  waves: readonly IndexWave[],
  basketId: string | null,
  regionId: string | undefined,
): IndexWave | null {
  const ofBasket = waves.filter((wave) => wave.basket_id === basketId);
  return ofBasket.find((wave) => wave.region_id === regionId) ?? ofBasket[0] ?? null;
}

/** Корзины недели в порядке ответа API. */
export function basketsOf(waves: readonly IndexWave[]): string[] {
  return [...new Set(waves.map((wave) => wave.basket_id))];
}

/** Всё состояние экрана: параметры адреса, регион шапки, PI недели, выбранная корзина и её волна. */
export function useIndexPage() {
  const [search, setSearch] = useSearchParams();
  const params = readParams(search);
  const update = (patch: Partial<IndexParams>) =>
    setSearch((previous) => writeParams(previous, patch), { replace: true });
  const { regionId } = useRegion();
  const flags = indexFlags(params.draft, params.exact);
  const week: WeekKey | null = parseWeek(params.week);
  const indexes = useBasketIndexes({
    ...flags,
    region_id: regionId,
    ...(week ? { iso_year: week.isoYear, number: week.number } : {}),
  });
  const weeks = useIndexWeeks(regionId);
  const waves = indexes.data?.waves ?? [];
  const basketIds = basketsOf(waves);
  const basketId =
    params.basket && basketIds.includes(params.basket) ? params.basket : (basketIds[0] ?? null);
  const shownWeek: WeekKey | null =
    indexes.data?.iso_year && indexes.data.number
      ? { isoYear: indexes.data.iso_year, number: indexes.data.number }
      : week;
  return {
    params,
    update,
    regionId,
    flags,
    indexes,
    weeks,
    shownWeek,
    basketIds,
    basketId,
    wave: pickWave(waves, basketId, regionId),
  };
}

export type IndexPageState = ReturnType<typeof useIndexPage>;
