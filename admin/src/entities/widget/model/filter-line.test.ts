import { describe, expect, it } from "vitest";
import type { WidgetCatalogItem, WidgetData, WidgetType } from "@/shared/api";
import { buildCatalog } from "@/shared/api/mock/widgets-catalog";
import { i18n } from "@/shared/i18n";
import { filterLine } from "./filter-line";

const { items } = buildCatalog();
const itemOf = (type: WidgetType): WidgetCatalogItem => {
  const found = items.find((item) => item.type === type);
  if (!found) throw new Error(type);
  return found;
};
const base = { t: i18n.t, locale: "ru" as const, names: {}, data: undefined };

describe("строка выбранных фильтров", () => {
  it("товар, названия фильтров и период", () => {
    const data: WidgetData = {
      type: "sku_price_history",
      empty_reason: null,
      sku: { id: "milk", code: "1", name: "Молоко Nestle 1 л" },
      weeks: [],
      series: [],
    };
    const line = filterLine({
      ...base,
      item: itemOf("sku_price_history"),
      filters: { sku_id: "milk", region_id: "r", basket_id: "k" },
      names: { region: "Ташкент", basket: "KVI" },
      data,
    });
    expect(line).toBe("Молоко Nestle 1 л · Ташкент · KVI · 12 недель");
  });

  it("значения по умолчанию: последний сбор, с чем сравнили и топ", () => {
    expect(filterLine({ ...base, item: itemOf("top_risers"), filters: {} })).toBe(
      "последний сбор · к прошлому сбору · Топ-10",
    );
  });

  it("сбор — датами того, что пришло", () => {
    const data: WidgetData = {
      type: "operator_rating",
      empty_reason: null,
      sort: "speed",
      operators: [],
      wave: {
        iso_year: 2026,
        number: 52,
        starts_at: "2026-12-20T19:00:00.000Z",
        ends_at: "2026-12-23T19:00:00.000Z",
        waves: [],
      },
    };
    const line = filterLine({
      ...base,
      item: itemOf("operator_rating"),
      filters: { sort: "speed", limit: 5 },
      data,
    });
    expect(line).toMatch(/^21–23 дек.* · Топ-5 · по скорости$/);
  });
});
