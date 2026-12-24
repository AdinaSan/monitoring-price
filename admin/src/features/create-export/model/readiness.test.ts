import { describe, expect, it } from "vitest";
import { isEmptyExport, readinessOf } from "./readiness";

const preview = (markets_total: number, markets_approved: number, markets_with_prices: number) => ({
  markets_total,
  markets_approved,
  markets_with_prices,
  temporary_link_ttl_days: 30,
});

describe("Готовность выгрузки", () => {
  it.each([
    ["approved", preview(6, 2, 5), "ready_approved", false],
    ["approved", preview(6, 0, 5), "empty_approved", true],
    ["draft", preview(6, 0, 5), "ready_draft", false],
    ["draft", preview(6, 0, 0), "empty_draft", true],
    ["approved", preview(0, 0, 0), "empty_markets", true],
    ["draft", preview(0, 0, 0), "empty_markets", true],
  ] as const)("%s, %o → %s", (scope, data, state, empty) => {
    expect(readinessOf(data, scope)).toBe(state);
    expect(isEmptyExport(state)).toBe(empty);
  });
});
