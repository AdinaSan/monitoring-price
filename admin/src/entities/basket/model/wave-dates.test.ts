import { describe, expect, it } from "vitest";
import { i18n } from "@/shared/i18n";
import { lastAllowedEnd, waveDatesErrors, waveLength, withStart } from "./wave-dates";

const T = i18n.t;

describe("Сроки волны", () => {
  it("оба дня входят в длину; начало сдвигает окончание с той же длиной", () => {
    const dates = { start: "2026-12-28", end: "2026-12-30", repeat: "week" } as const;
    expect(waveLength(dates)).toBe(3);
    expect(withStart(dates, "2027-01-04")).toMatchObject({
      start: "2027-01-04",
      end: "2027-01-06",
    });
  });

  it("предел длины зависит от повтора", () => {
    expect(lastAllowedEnd("2026-12-28", "week")).toBe("2027-01-03");
    expect(lastAllowedEnd("2026-12-28", "once")).toBe("2027-01-27");
    expect(
      waveDatesErrors({ start: "2026-12-28", end: "2027-01-04", repeat: "week" }, T).end,
    ).toBeDefined();
    expect(waveDatesErrors({ start: "2026-12-28", end: "2027-01-04", repeat: "once" }, T)).toEqual(
      {},
    );
  });

  it("не выбрано начало или окончание, окончание раньше начала — ошибка у поля", () => {
    expect(waveDatesErrors({ start: "", end: "", repeat: "once" }, T).start).toBeDefined();
    expect(waveDatesErrors({ start: "2026-12-28", end: "", repeat: "once" }, T).end).toBeDefined();
    expect(
      waveDatesErrors({ start: "2026-12-28", end: "2026-12-27", repeat: "once" }, T).end,
    ).toBeDefined();
  });
});
