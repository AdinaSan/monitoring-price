import { describe, expect, it } from "vitest";
import type { Metric } from "@/shared/api";
import { i18n } from "@/shared/i18n";
import {
  EMPTY_METRIC,
  metricSchema,
  metricToValues,
  valuesToCreate,
  valuesToUpdate,
} from "./metric-schema";

const t = i18n.t.bind(i18n);

const valid = {
  ...EMPTY_METRIC,
  code: "pi_promo",
  name_ru: "PI промо",
  name_uz: "Aksiya PI",
  name_en: "Promo PI",
  formula: "SUM(our_price, found)",
};

const standard: Metric = {
  code: "pi",
  name: { ru: "Прайс-индекс (PI)", uz: "Narx indeksi (PI)", en: "Price index (PI)" },
  formula: "SUM(our_price, found)",
  format: "number",
  decimals: 2,
  level: "competitor",
  is_standard: true,
  is_customized: false,
  default_formula: "SUM(our_price, found)",
  fields: ["our_price", "found"],
  version: 1,
  updated_at: null,
};

describe("metricSchema", () => {
  it("принимает корректную новую метрику", () => {
    expect(metricSchema(t, true).safeParse(valid).success).toBe(true);
  });

  it("код только при создании: формат a-z0-9_, с буквы", () => {
    expect(metricSchema(t, true).safeParse({ ...valid, code: "Pi" }).success).toBe(false);
    expect(metricSchema(t, true).safeParse({ ...valid, code: "1pi" }).success).toBe(false);
    expect(metricSchema(t, false).safeParse({ ...valid, code: "" }).success).toBe(true);
  });

  it("названия на трёх языках и формула обязательны, длина ограничена", () => {
    const schema = metricSchema(t, true);
    expect(schema.safeParse({ ...valid, name_uz: "  " }).success).toBe(false);
    expect(schema.safeParse({ ...valid, name_en: "x".repeat(101) }).success).toBe(false);
    expect(schema.safeParse({ ...valid, formula: "" }).success).toBe(false);
    expect(schema.safeParse({ ...valid, formula: "x".repeat(2001) }).success).toBe(false);
  });

  it("знаки после запятой — целое от 0 до 6", () => {
    const schema = metricSchema(t, true);
    expect(schema.safeParse({ ...valid, decimals: "6" }).success).toBe(true);
    expect(schema.safeParse({ ...valid, decimals: "7" }).success).toBe(false);
    expect(schema.safeParse({ ...valid, decimals: "1.5" }).success).toBe(false);
    expect(schema.safeParse({ ...valid, decimals: "" }).success).toBe(false);
  });
});

describe("значения формы и тело запроса", () => {
  it("создание: названия собираются в name{ru,uz,en}, знаки — число", () => {
    expect(valuesToCreate({ ...valid, decimals: "2" })).toEqual({
      code: "pi_promo",
      name: { ru: "PI промо", uz: "Aksiya PI", en: "Promo PI" },
      formula: "SUM(our_price, found)",
      format: "number",
      decimals: 2,
      level: "competitor",
    });
  });

  it("изменение стандартной метрики не отправляет level (он зафиксирован)", () => {
    const body = valuesToUpdate({ ...metricToValues(standard), level: "sku" }, standard);
    expect(body).not.toHaveProperty("level");
    expect(body.decimals).toBe(2);
  });

  it("изменение своей метрики отправляет level", () => {
    const custom: Metric = { ...standard, code: "mine", is_standard: false };
    expect(valuesToUpdate({ ...metricToValues(custom), level: "sku" }, custom).level).toBe("sku");
  });
});
