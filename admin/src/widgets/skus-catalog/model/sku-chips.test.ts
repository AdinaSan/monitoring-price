import { describe, expect, it, vi } from "vitest";
import { i18n } from "@/shared/i18n";
import { skuChips } from "./sku-chips";
import { INITIAL_SKU_FILTERS, type SkuFilterValues } from "./use-sku-filters";

describe("Метки выбранных фильтров SKU", () => {
  it("без выбора меток нет; поиск и категория метками не дублируются", () => {
    expect(
      skuChips({ ...INITIAL_SKU_FILTERS, q: "рис", categoryId: "c1" }, vi.fn(), i18n.t),
    ).toEqual([]);
  });

  it("каждая метка возвращает свой фильтр к исходному значению", () => {
    const chosen: SkuFilterValues = {
      ...INITIAL_SKU_FILTERS,
      set: "none",
      noEan: true,
      inBaskets: true,
      source: "sap",
      group: "fresh",
      archive: "all",
      sort: "code:asc",
    };
    let restored = chosen;
    const update = (patch: Partial<SkuFilterValues>) => {
      restored = { ...restored, ...patch };
    };
    const chips = skuChips(chosen, update, i18n.t);
    expect(chips.map((chip) => chip.label)).toEqual([
      "Без набора",
      "Только без штрихкода",
      "Только из корзин",
      "SAP",
      "Свежие",
      "Все",
      "Порядок: По коду",
    ]);
    for (const chip of chips) chip.onRemove();
    expect(restored).toEqual(INITIAL_SKU_FILTERS);
  });
});
