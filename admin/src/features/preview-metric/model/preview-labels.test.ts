import { describe, expect, it } from "vitest";
import { i18n } from "@/shared/i18n";
import { previewLabel, type PreviewLookups } from "./preview-labels";

const lookups: PreviewLookups = {
  chains: new Map([["c1", "Сеть А"]]),
  regions: new Map([["r1", "г. Ташкент"]]),
  categories: new Map([["k1", "Молочные продукты"]]),
  skus: new Map([["s1", "Молоко 1 л"]]),
};
const tr = i18n.t.bind(i18n);
const none = { chain_id: null, region_id: null, sku_id: null, category_id: null, km_number: null };

describe("previewLabel: разрез строки предпросмотра", () => {
  it("SKU в регионе: название SKU, затем регион", () => {
    expect(previewLabel({ ...none, sku_id: "s1", region_id: "r1" }, lookups, tr)).toEqual({
      title: "Молоко 1 л",
      parts: ["г. Ташкент"],
    });
  });

  it("сеть × категория и сеть × КМ", () => {
    expect(previewLabel({ ...none, chain_id: "c1", category_id: "k1" }, lookups, tr)).toEqual({
      title: "Сеть А",
      parts: ["Молочные продукты"],
    });
    expect(previewLabel({ ...none, chain_id: "c1", km_number: 3 }, lookups, tr).parts).toEqual([
      "КМ 3",
    ]);
  });

  it("все поля пустые — «Вся волна»", () => {
    expect(previewLabel(none, lookups, tr)).toEqual({ title: "Вся волна", parts: [] });
  });

  it("названия нет в справочниках — хвост id вместо пустоты", () => {
    expect(previewLabel({ ...none, chain_id: "unknown-id-123456" }, lookups, tr).title).toBe(
      "…123456",
    );
  });
});
