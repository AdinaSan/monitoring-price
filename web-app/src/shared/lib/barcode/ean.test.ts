import { describe, expect, it } from "vitest";
import {
  expandUpcE,
  formatEan,
  gs1CheckDigit,
  isCanonicalEan,
  parseManualEan,
  toCanonicalEan,
} from "./ean";

describe("EAN/UPC (GS1)", () => {
  it("считает контрольную цифру", () => {
    expect(gs1CheckDigit("400638133393")).toBe(1);
    expect(gs1CheckDigit("9638507")).toBe(4);
    expect(gs1CheckDigit("03600029145")).toBe(2);
  });

  it("каноническая форма — 8 или 13 цифр с верной контрольной", () => {
    expect(isCanonicalEan("4006381333931")).toBe(true);
    expect(isCanonicalEan("96385074")).toBe(true);
    expect(isCanonicalEan("4006381333932")).toBe(false);
    expect(isCanonicalEan("036000291452")).toBe(false);
    expect(isCanonicalEan("40063813339a1")).toBe(false);
  });

  it("разворачивает UPC-E в UPC-A по всем правилам последней цифры", () => {
    expect(expandUpcE("04252614")).toBe("042100005264");
    expect(expandUpcE("01234565")).toBe("012345000065");
    expect(expandUpcE("01234531")).toBe("012300000451");
    expect(expandUpcE("01234543")).toBe("012340000053");
    expect(expandUpcE("01234560")).toBeNull();
    expect(expandUpcE("21234565")).toBeNull();
  });

  it("приводит распознанный код к форме API", () => {
    expect(toCanonicalEan("4006381333931", "ean_13")).toBe("4006381333931");
    expect(toCanonicalEan("96385074", "ean_8")).toBe("96385074");
    expect(toCanonicalEan("036000291452", "upc_a")).toBe("0036000291452");
    expect(toCanonicalEan("04252614", "upc_e")).toBe("0042100005264");
    expect(toCanonicalEan("4006381333932", "ean_13")).toBeNull();
    expect(toCanonicalEan("96385074", "ean_13")).toBeNull();
  });

  it("принимает ручной ввод с пробелами; UPC-A получает ведущий ноль", () => {
    expect(parseManualEan("4 006381 333931")).toBe("4006381333931");
    expect(parseManualEan("036000-291452")).toBe("0036000291452");
    expect(parseManualEan("9638 5074")).toBe("96385074");
    expect(parseManualEan("4006381333932")).toBeNull();
    expect(parseManualEan("12345")).toBeNull();
    expect(parseManualEan("")).toBeNull();
  });

  it("подписывает код группами цифр", () => {
    expect(formatEan("4780012104233")).toBe("4 780 012 104 233");
    expect(formatEan("96385074")).toBe("9638 5074");
    expect(formatEan("123")).toBe("123");
  });
});
