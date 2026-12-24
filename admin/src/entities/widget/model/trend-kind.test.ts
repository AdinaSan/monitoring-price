import { describe, expect, it } from "vitest";
import { priceTicks } from "../ui/parts/chart-style";
import { trendKind } from "./trend-kind";

const series = (...values: (number | null)[][]) =>
  values.map((items, index) => ({ key: String(index), name: String(index), values: items }));
/** Разделитель тысяч у локали — неразрывный пробел. */
const plain = (text: string) => text.replace(/\s/g, " ");

describe("вид ряда цен", () => {
  it("цены за одну неделю — числа, а не график", () => {
    expect(trendKind(series([null, 97_359], [null, 21_490]))).toBe("single");
    expect(trendKind([])).toBe("single");
  });
  it("очень разные суммы — каждой своя шкала, близкие — общий график", () => {
    expect(trendKind(series([97_000, 97_359], [21_000, 21_490]))).toBe("panels");
    expect(trendKind(series([14_000, 14_500], [15_000, 15_900]))).toBe("chart");
  });
});

describe("подписи оси цен", () => {
  const thousands = (value: string) => `${value} тыс.`;
  it("большой разброс — в тысячах, малый — целиком", () => {
    expect(plain(priceTicks([20_000, 100_000], "ru", thousands)(60_000))).toBe("60 тыс.");
    expect(plain(priceTicks([14_000, 14_500], "ru", thousands)(14_050))).toBe("14 050");
  });
});
