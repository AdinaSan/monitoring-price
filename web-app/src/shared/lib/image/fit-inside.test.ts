import { describe, expect, it } from "vitest";
import { fitInside } from "./fit-inside";

describe("fitInside", () => {
  it("shrinks the long side to the limit keeping proportions", () => {
    expect(fitInside(4032, 3024, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitInside(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 });
  });

  it("does not enlarge a small photo", () => {
    expect(fitInside(800, 600, 1600)).toEqual({ width: 800, height: 600 });
  });
});
