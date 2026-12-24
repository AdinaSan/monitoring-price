import { describe, expect, it } from "vitest";
import { formatDateText, maskDateText, parseDateText } from "./date-text";

const TODAY = new Date(2026, 11, 24);

describe("дата акции, введённая цифрами", () => {
  it("ставит точки по мере ввода и не пускает лишнее", () => {
    expect(maskDateText("3")).toBe("3");
    expect(maskDateText("3112")).toBe("31.12");
    expect(maskDateText("311220")).toBe("31.12.20");
    expect(maskDateText("31.12.2026")).toBe("31.12.2026");
    expect(maskDateText("31a12b2026999")).toBe("31.12.2026");
  });

  it("показывает сохранённую дату по-человечески", () => {
    expect(formatDateText("2026-12-31")).toBe("31.12.2026");
    expect(formatDateText("")).toBe("");
  });

  it("разбирает дату с годом, с двумя цифрами года и без года", () => {
    expect(parseDateText("31.12.2026", TODAY)).toBe("2026-12-31");
    expect(parseDateText("05.01.27", TODAY)).toBe("2027-01-05");
    expect(parseDateText("31.12", TODAY)).toBe("2026-12-31");
    expect(parseDateText("24.12", TODAY)).toBe("2026-12-24");
    // Без года и уже прошла в этом году — значит, в следующем.
    expect(parseDateText("05.01", TODAY)).toBe("2027-01-05");
  });

  it("пустое поле — даты нет; не дата — отказ", () => {
    expect(parseDateText("", TODAY)).toBe("");
    expect(parseDateText("31.02.2027", TODAY)).toBeNull();
    expect(parseDateText("5.1", TODAY)).toBeNull();
    expect(parseDateText("31.13", TODAY)).toBeNull();
    expect(parseDateText("31.12.202", TODAY)).toBeNull();
  });
});
