import { describe, expect, it } from "vitest";
import type { LayoutWidget, WidgetCatalogItem } from "@/shared/api";
import { cleanFilters, effectiveFilters, missingRequired, orderedFilters } from "./filters";
import {
  addWidget,
  canAddWidget,
  MAX_DASHBOARD_WIDGETS,
  moveWidget,
  newWidgetId,
  removeWidget,
  stepSize,
  updateWidget,
} from "./layout";

const widget = (id: string, type: LayoutWidget["type"] = "top_risers"): LayoutWidget => ({
  id,
  type,
  size: "half",
  filters: {},
});

const HISTORY: WidgetCatalogItem = {
  type: "sku_price_history",
  category: "prices",
  title_key: "widgets.sku_price_history.title",
  description_key: "widgets.sku_price_history.description",
  sizes: ["half", "full"],
  default_size: "half",
  filters: [
    { key: "sku_id", required: true },
    { key: "chain_id", required: false },
    { key: "region_id", required: false },
    { key: "weeks", required: false },
  ],
  endpoint: "/api/v1/admin/widgets/sku_price_history",
};

const REGIONS_ONLY: WidgetCatalogItem = {
  ...HISTORY,
  type: "region_comparison",
  filters: [{ key: "wave", required: false }],
};

describe("Раскладка дашборда (AD-7.01)", () => {
  it("новый id свободен и не длиннее 64 символов", () => {
    const widgets = [widget("top_risers-2"), widget("x")];
    const id = newWidgetId("top_risers", widgets);
    expect(widgets.map((item) => item.id)).not.toContain(id);
    expect(id.length).toBeLessThanOrEqual(64);
  });

  it("добавляет в конец, убирает и меняет размер и фильтры одного виджета", () => {
    const added = addWidget([widget("a")], { type: "wave_coverage", size: "narrow", filters: {} });
    expect(added.map((item) => item.type)).toEqual(["top_risers", "wave_coverage"]);
    expect(removeWidget(added, "a").map((item) => item.type)).toEqual(["wave_coverage"]);
    const updated = updateWidget(added, "a", { size: "full", filters: { limit: 5 } });
    expect(updated[0]).toMatchObject({ id: "a", size: "full", filters: { limit: 5 } });
    expect(updated[1]).toBe(added[1]);
  });

  it("сдвигает на одно место, у края — без изменений", () => {
    const widgets = [widget("a"), widget("b"), widget("c")];
    expect(moveWidget(widgets, "b", "up").map((item) => item.id)).toEqual(["b", "a", "c"]);
    expect(moveWidget(widgets, "b", "down").map((item) => item.id)).toEqual(["a", "c", "b"]);
    expect(moveWidget(widgets, "a", "up").map((item) => item.id)).toEqual(["a", "b", "c"]);
    expect(moveWidget(widgets, "c", "down").map((item) => item.id)).toEqual(["a", "b", "c"]);
  });

  it("не больше 24 виджетов", () => {
    const full = Array.from({ length: MAX_DASHBOARD_WIDGETS }, (_, n) => widget(String(n)));
    expect(canAddWidget(full)).toBe(false);
    expect(canAddWidget(full.slice(1))).toBe(true);
  });
});

describe("Фильтры виджета", () => {
  it("SKU обязателен у истории цены; поля — в порядке показа", () => {
    expect(missingRequired(HISTORY, {})).toEqual(["sku_id"]);
    expect(missingRequired(HISTORY, { sku_id: "s" })).toEqual([]);
    expect(orderedFilters(HISTORY)).toEqual(["sku_id", "region_id", "chain_id", "weeks"]);
  });

  it("очистка оставляет только понятные виджету поля без пустых значений", () => {
    expect(cleanFilters(HISTORY, { sku_id: "s", chain_id: undefined, limit: 5, weeks: 8 })).toEqual(
      { sku_id: "s", weeks: 8 },
    );
  });

  it("регион шапки подставляется, только если виджет его понимает и свой не задан", () => {
    expect(effectiveFilters(HISTORY, {}, "r1")).toEqual({ region_id: "r1" });
    expect(effectiveFilters(HISTORY, { region_id: "r2" }, "r1")).toEqual({ region_id: "r2" });
    expect(effectiveFilters(REGIONS_ONLY, {}, "r1")).toEqual({});
    expect(effectiveFilters(HISTORY, {}, null)).toEqual({});
  });
});

describe("шаг размера", () => {
  it("идёт по допустимым размерам, у края — `null`", () => {
    expect(stepSize(["narrow", "half", "full"], "narrow", "wider")).toBe("half");
    expect(stepSize(["narrow", "half", "full"], "narrow", "narrower")).toBeNull();
    expect(stepSize(["narrow", "half", "full"], "full", "wider")).toBeNull();
  });
  it("пропускает размер, которого у виджета нет", () => {
    expect(stepSize(["narrow", "full"], "narrow", "wider")).toBe("full");
    expect(stepSize(["half", "full"], "full", "narrower")).toBe("half");
  });
});
