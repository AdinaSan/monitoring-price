import { describe, expect, it } from "vitest";
import {
  deviationTone,
  formatContribution,
  formatDeviation,
  formatPi,
  formatShare,
  piMeaning,
} from "./pi-format";

describe("PI на экране: два знака и смысл словами", () => {
  it("0,91 → дешевле на 9%, 1,04 → дороже на 4%", () => {
    expect(piMeaning(0.91)).toEqual({ tone: "cheaper", percent: 9 });
    expect(piMeaning(1.0412)).toEqual({ tone: "pricier", percent: 4 });
  });

  it("округлилось до 0% — паритет, даже если не ровно 1", () => {
    expect(piMeaning(1)).toEqual({ tone: "parity", percent: 0 });
    expect(piMeaning(0.996)).toEqual({ tone: "parity", percent: 0 });
  });

  it("два знака с разделителем языка; null — прочерк", () => {
    expect(formatPi(0.989467, "ru")).toBe("0,99");
    expect(formatPi(0.989467, "en")).toBe("0.99");
    expect(formatPi(null, "ru")).toBe("—");
  });

  it("доля, отклонение и вклад — проценты со знаком", () => {
    expect(formatShare(0.0667, "ru")).toMatch(/^7\s?%$/u);
    expect(formatDeviation(-0.05, "en")).toMatch(/^−5\.0\s?%$/u);
    expect(formatContribution(0.0036, "en")).toMatch(/^\+0\.36\s?%$/u);
  });

  it("тон отклонения по знаку: мы дешевле — зелёный", () => {
    expect(deviationTone(-0.0001)).toBe("cheaper");
    expect(deviationTone(0.02)).toBe("pricier");
    expect(deviationTone(0)).toBe("parity");
    expect(deviationTone(null)).toBe("parity");
  });
});
