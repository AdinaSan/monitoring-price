import { describe, expect, it } from "vitest";
import { packLabel, type PackUnit } from "./pack-label";

const UNITS: Readonly<Partial<Record<PackUnit, string>>> = { kg: "кг", ml: "мл" };
const unitLabel = (unit: PackUnit) => UNITS[unit] ?? unit;

describe("packLabel", () => {
  it("prints the quantity with the unit in the interface language", () => {
    expect(packLabel({ qty: 1, unit: "kg" }, unitLabel)).toBe("1 кг");
    expect(packLabel({ qty: 900, unit: "ml" }, unitLabel)).toBe("900 мл");
  });
});
