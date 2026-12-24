import { describe, expect, it } from "vitest";
import type { DashboardPeriod } from "@/entities/dashboard";
import type { WidgetCatalogItem, WidgetType } from "@/shared/api";
import { buildCatalog } from "@/shared/api/mock/widgets-catalog";
import { i18n } from "@/shared/i18n";
import { filterLine } from "./filter-line";
import { effectiveFilters, hasPinnedWave } from "./filters";

const { items } = buildCatalog();
const itemOf = (type: WidgetType): WidgetCatalogItem => {
  const found = items.find((item) => item.type === type);
  if (!found) throw new Error(type);
  return found;
};
const PERIOD: DashboardPeriod = { week: { isoYear: 2026, number: 48 }, trendWeeks: 26 };
const OWN: DashboardPeriod = { week: null, trendWeeks: null };

describe("общий период дашборда в фильтрах виджета", () => {
  it("неделя достаётся виджету со сбором, длина — виджету с рядом", () => {
    expect(effectiveFilters(itemOf("operator_rating"), { limit: 5 }, null, PERIOD)).toEqual({
      limit: 5,
      iso_year: 2026,
      number: 48,
    });
    expect(effectiveFilters(itemOf("basket_cost"), { weeks: 4 }, null, PERIOD)).toMatchObject({
      weeks: 26,
    });
  });

  it("закреплённый в настройках сбор не меняется", () => {
    const item = itemOf("operator_rating");
    const pinned = { wave_id: "w1" };
    expect(hasPinnedWave(item, pinned)).toBe(true);
    expect(hasPinnedWave(item, {})).toBe(false);
    expect(effectiveFilters(item, pinned, null, PERIOD)).toEqual(pinned);
  });

  it("«Как в виджете» и «Последняя неделя» оставляют настройки как есть", () => {
    expect(effectiveFilters(itemOf("basket_cost"), { weeks: 4 }, null, OWN)).toEqual({ weeks: 4 });
  });

  it("строка фильтров показывает применённое: даты недели и длину ряда", () => {
    const line = (type: WidgetType) => {
      const item = itemOf(type);
      const filters = effectiveFilters(item, {}, null, PERIOD);
      return filterLine({ item, filters, names: {}, data: undefined, t: i18n.t, locale: "ru" });
    };
    expect(line("operator_rating")).toMatch(/^23–29 ноя/);
    expect(line("basket_cost")).toContain("26 недель");
  });
});
