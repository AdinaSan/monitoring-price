import { describe, expect, it } from "vitest";
import { toHoursMinutes } from "./duration";

describe("toHoursMinutes", () => {
  it("splits minutes into hours and the rest", () => {
    expect(toHoursMinutes(112)).toEqual({ hours: 1, minutes: 52 });
    expect(toHoursMinutes(45)).toEqual({ hours: 0, minutes: 45 });
    expect(toHoursMinutes(-3)).toEqual({ hours: 0, minutes: 0 });
  });
});
