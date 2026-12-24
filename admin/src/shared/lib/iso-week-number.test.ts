import { describe, expect, it } from "vitest";
import { isoWeekNumber } from "./iso-date";

describe("Номер ISO-недели", () => {
  it.each([
    ["2026-01-01", 1],
    ["2026-12-14", 51],
    ["2026-12-31", 53],
    ["2027-01-03", 53],
    ["2027-01-04", 1],
  ])("%s → %i", (date, week) => {
    expect(isoWeekNumber(date)).toBe(week);
  });
});
