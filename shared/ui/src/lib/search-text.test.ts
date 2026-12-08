import { describe, expect, it } from "vitest";
import { matchesSearch, normalizeSearchText } from "./search-text";

describe("normalizeSearchText", () => {
  it("снимает регистр, диакритику узбекской латиницы и апострофы", () => {
    expect(normalizeSearchText("  Fargʼona  ")).toBe("fargona");
    expect(normalizeSearchText("Öşkent Çağ")).toBe("oskent cag");
    expect(normalizeSearchText("Ёлка")).toBe("елка");
  });
});

describe("matchesSearch", () => {
  const andijan = ["Андижанская обл.", "Andijon viloyati", "Andijan Region"];

  it("пустой запрос подходит всем", () => {
    expect(matchesSearch(andijan, "   ")).toBe(true);
  });

  it("ищет без регистра по любому языку", () => {
    expect(matchesSearch(andijan, "АНДИЖ")).toBe(true);
    expect(matchesSearch(andijan, "andijon")).toBe(true);
    expect(matchesSearch(andijan, "region")).toBe(true);
    expect(matchesSearch(andijan, "самарк")).toBe(false);
  });

  it("находит узбекские названия без набора ʼ и диакритики", () => {
    expect(matchesSearch(["Fargʼona viloyati"], "farg'ona")).toBe(true);
    expect(matchesSearch(["Fargʼona viloyati"], "fargona")).toBe(true);
    expect(matchesSearch(["Toşkent şahri"], "toskent")).toBe(true);
  });

  it("слова запроса — в любом порядке, но в одной строке", () => {
    expect(matchesSearch(andijan, "обл андиж")).toBe(true);
    expect(matchesSearch(andijan, "андиж region")).toBe(false);
  });
});
