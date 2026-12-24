import { describe, expect, it } from "vitest";
import { isoWeekNumber, isoWeekStart } from "./iso-date";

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

describe("Понедельник ISO-недели", () => {
  it.each([
    [2026, 1, "2025-12-29"],
    [2026, 52, "2026-12-21"],
    [2026, 53, "2026-12-28"],
    [2027, 1, "2027-01-04"],
  ])("%i, неделя %i → %s", (year, week, monday) => {
    expect(isoWeekStart(year, week)).toBe(monday);
  });
});
