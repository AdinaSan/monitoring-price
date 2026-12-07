import { describe, expect, it } from "vitest";
import { pricePerOurPack } from "./pack-conversion";

describe("pricePerOurPack", () => {
  it("converts 900 g for 29 900 to our 1 kg", () => {
    expect(
      Math.round(pricePerOurPack(29_900, { qty: 900, unit: "g" }, { qty: 1, unit: "kg" }) ?? 0),
    ).toBe(33_222);
  });

  it("converts a loose price per kg to our 3 kg bag", () => {
    expect(pricePerOurPack(6_450, { qty: 1, unit: "kg" }, { qty: 3, unit: "kg" })).toBe(19_350);
  });

  it("returns null for different dimensions or an unknown pack", () => {
    expect(pricePerOurPack(10_000, { qty: 1, unit: "pcs" }, { qty: 1, unit: "kg" })).toBeNull();
    expect(pricePerOurPack(10_000, { qty: 1, unit: "kg" }, null)).toBeNull();
  });
});
