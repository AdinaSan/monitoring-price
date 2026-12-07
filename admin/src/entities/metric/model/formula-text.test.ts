import { describe, expect, it } from "vitest";
import { functionSnippet, insertSnippet, splitAtIssue } from "./formula-text";

describe("splitAtIssue: подсветка символа с ошибкой", () => {
  it("режет формулу на «до», символ и «после» по позиции", () => {
    expect(splitAtIssue("SUM(price)", 4)).toEqual({ before: "SUM(", mark: "p", after: "rice)" });
  });

  it("позиция за концом строки — пустая отметка после последнего символа", () => {
    expect(splitAtIssue("SUM(", 4)).toEqual({ before: "SUM(", mark: "", after: "" });
    expect(splitAtIssue("SUM(", 99)).toEqual({ before: "SUM(", mark: "", after: "" });
  });

  it("отрицательная позиция сводится к началу", () => {
    expect(splitAtIssue("ab", -3)).toEqual({ before: "", mark: "a", after: "b" });
  });
});

describe("insertSnippet: вставка подсказки на место курсора", () => {
  it("вставляет в позицию курсора и ставит курсор после фрагмента", () => {
    expect(insertSnippet("SUM(, found)", 4, 4, "our_price")).toEqual({
      value: "SUM(our_price, found)",
      caret: 13,
    });
  });

  it("заменяет выделение", () => {
    expect(insertSnippet("AVERAGE(xxx)", 8, 11, "found")).toEqual({
      value: "AVERAGE(found)",
      caret: 13,
    });
  });

  it("выделение справа налево обрабатывается так же", () => {
    expect(insertSnippet("a b c", 3, 1, "X").value).toBe("aX c");
  });

  it("курсор внутри фрагмента — между скобками функции", () => {
    const snippet = functionSnippet({ name: "SUM", max_args: 2 });
    expect(snippet).toEqual({ text: "SUM()", caretInside: 4 });
    expect(insertSnippet("", 0, 0, snippet.text, snippet.caretInside)).toEqual({
      value: "SUM()",
      caret: 4,
    });
  });

  it("функция без аргументов: курсор после скобок", () => {
    expect(functionSnippet({ name: "NA", max_args: 0 })).toEqual({ text: "NA()", caretInside: 4 });
  });
});
