import { describe, expect, test } from "bun:test";
import {
  formatCount,
  formatDate,
  formatDateRange,
  formatDelta,
  formatDuration,
  formatPercent,
  formatPrice,
} from "../index";

const N = " ";
const M = "−";
const D = "–";

describe("formatPrice", () => {
  test("ru", () => expect(formatPrice(12900, "ru")).toBe(`12${N}900${N}сум`));
  test("uz", () => expect(formatPrice(12900, "uz")).toBe(`12${N}900${N}soʻm`));
  test("en", () => expect(formatPrice(12900, "en")).toBe(`12,900${N}UZS`));
  test("rounds to whole sums and groups millions", () => {
    expect(formatPrice(1234567.6, "ru")).toBe(`1${N}234${N}568${N}сум`);
    expect(formatPrice(0, "en")).toBe(`0${N}UZS`);
  });
  test("uses the uzbek modifier letter ʻ (U+02BB)", () => {
    expect(formatPrice(1, "uz")).toContain("ʻ");
  });
});

describe("formatDate", () => {
  const date = "2026-10-26T09:05:00Z"; // 14:05 in Tashkent (UTC+5)
  test("short", () => {
    expect(formatDate(date, "ru")).toBe("26 окт");
    expect(formatDate(date, "uz")).toBe("26-okt");
    expect(formatDate(date, "en")).toBe("Oct 26");
  });
  test("date and time in Asia/Tashkent", () => {
    expect(formatDate(date, "ru", "dateTime")).toBe("26 окт, 14:05");
    expect(formatDate(date, "uz", "dateTime")).toBe("26-okt, 14:05");
    expect(formatDate(date, "en", "dateTime")).toBe("Oct 26, 14:05");
  });
  test("time zone parameter and day rollover", () => {
    const late = new Date("2026-10-26T20:30:00Z");
    expect(formatDate(late, "en")).toBe("Oct 27");
    expect(formatDate(late, "en", "short", "UTC")).toBe("Oct 26");
  });
  test("rejects invalid dates", () => {
    expect(() => formatDate("nope", "ru")).toThrow(RangeError);
  });
});

describe("formatDateRange", () => {
  const start = "2026-11-02T08:00:00Z";
  const end = "2026-11-08T08:00:00Z";
  test("same month", () => {
    expect(formatDateRange(start, end, "ru")).toBe(`2${D}8 ноя`);
    expect(formatDateRange(start, end, "uz")).toBe(`2${D}8-noy`);
    expect(formatDateRange(start, end, "en")).toBe(`Nov 2${D}8`);
  });
  test("across months", () => {
    const from = "2026-10-28T08:00:00Z";
    expect(formatDateRange(from, end, "ru")).toBe(`28 окт ${D} 8 ноя`);
    expect(formatDateRange(from, end, "uz")).toBe(`28-okt ${D} 8-noy`);
    expect(formatDateRange(from, end, "en")).toBe(`Oct 28 ${D} Nov 8`);
  });
  test("single day", () => {
    expect(formatDateRange(start, start, "en")).toBe("Nov 2");
  });
});

describe("formatCount", () => {
  test("ru", () => expect(formatCount(38, 100, "ru")).toBe("38 из 100"));
  test("uz", () => expect(formatCount(38, 100, "uz")).toBe("100 tadan 38 tasi"));
  test("en", () => expect(formatCount(38, 100, "en")).toBe("38 of 100"));
  test("groups large totals", () => expect(formatCount(1, 12000, "en")).toBe("1 of 12,000"));
});

describe("formatPercent", () => {
  test("ru", () => expect(formatPercent(38, "ru")).toBe(`38${N}%`));
  test("uz", () => expect(formatPercent(38, "uz")).toBe("38%"));
  test("en with decimals", () => expect(formatPercent(12.5, "en", 1)).toBe("12.5%"));
  test("decimal comma in ru", () => expect(formatPercent(12.5, "ru", 1)).toBe(`12,5${N}%`));
});

describe("formatDelta", () => {
  test("positive gets +", () => {
    expect(formatDelta(12, "ru")).toBe("+12");
    expect(formatDelta(12, "uz")).toBe("+12");
    expect(formatDelta(12, "en")).toBe("+12");
  });
  test("negative gets real minus U+2212", () => {
    expect(formatDelta(-5, "ru")).toBe(`${M}5`);
    expect(formatDelta(-5, "uz")).toBe(`${M}5`);
    expect(formatDelta(-5, "en")).toBe(`${M}5`);
  });
  test("zero has no sign, tiny negatives round to zero", () => {
    expect(formatDelta(0, "en")).toBe("0");
    expect(formatDelta(-0.01, "en")).toBe("0");
  });
  test("units", () => {
    expect(formatDelta(3.5, "ru", { unit: "percent", fractionDigits: 1 })).toBe(`+3,5${N}%`);
    expect(formatDelta(-1200, "en", { unit: "price" })).toBe(`${M}1,200${N}UZS`);
    expect(formatDelta(1200, "uz", { unit: "price" })).toBe(`+1${N}200${N}soʻm`);
  });
});

describe("formatDuration", () => {
  const seconds = 3600 + 48 * 60 + 20;
  test("hours and minutes", () => {
    expect(formatDuration(seconds, "ru")).toBe("1ч 48м");
    expect(formatDuration(seconds, "uz")).toBe("1 soat 48 daq");
    expect(formatDuration(seconds, "en")).toBe("1h 48m");
  });
  test("omits zero parts", () => {
    expect(formatDuration(7200, "en")).toBe("2h");
    expect(formatDuration(5 * 60, "ru")).toBe("5м");
  });
  test("under a minute shows seconds", () => {
    expect(formatDuration(45, "ru")).toBe("45с");
    expect(formatDuration(45, "uz")).toBe("45 son");
    expect(formatDuration(45, "en")).toBe("45s");
  });
  test("zero and negative", () => {
    expect(formatDuration(0, "en")).toBe("0m");
    expect(formatDuration(-10, "ru")).toBe("0м");
  });
});
