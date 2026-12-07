import { describe, expect, it } from "vitest";
import { formatMetricValue } from "./metric-format";

const NBSP = " ";

describe("formatMetricValue: значение по формату метрики", () => {
  it("number: знаки по decimals, PI — 2 знака", () => {
    expect(formatMetricValue(0.989467, "number", 2, "ru", "сум")).toBe("0,99");
    expect(formatMetricValue(1234.5, "number", 0, "en", "UZS")).toBe("1,235");
  });

  it("percent: доля ×100 со знаком процента", () => {
    expect(formatMetricValue(0.25, "percent", 0, "ru", "сум")).toBe(`25${NBSP}%`);
    expect(formatMetricValue(-0.0321, "percent", 1, "en", "UZS")).toContain("3.2");
  });

  it("sum: число в сумах с единицей", () => {
    expect(formatMetricValue(14800, "sum", 0, "ru", "сум")).toBe(`14${NBSP}800${NBSP}сум`);
    expect(formatMetricValue(14800.5, "sum", 1, "uz", "soʻm")).toContain("14");
  });

  it("null — прочерк (посчитать нельзя)", () => {
    expect(formatMetricValue(null, "number", 2, "ru", "сум")).toBe("—");
    expect(formatMetricValue(null, "percent", 1, "ru", "сум")).toBe("—");
  });
});
