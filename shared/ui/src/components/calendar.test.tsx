import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderUi } from "../test/render";
import { Calendar } from "./calendar";
import { calendarWeekday } from "./calendar-locale";

const SEPTEMBER = new Date(2026, 8, 1);
const WEDNESDAY = new Date(2026, 8, 2);
const SATURDAY = new Date(2026, 8, 5);

function show(locale: "ru" | "uz" | "en") {
  renderUi(<Calendar mode="single" locale={locale} month={SEPTEMBER} selected={WEDNESDAY} />);
}

describe("Calendar", () => {
  it("узбекский — в новом алфавите, без sh и ch", () => {
    show("uz");
    expect(screen.getByRole("grid", { name: "Sentabr 2026" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Çorşanba, 2-sentabr, 2026, tanlangan" }),
    ).toBeInTheDocument();
    expect([WEDNESDAY, SATURDAY].map((day) => calendarWeekday(day, "uz"))).toEqual(["Ço", "Şa"]);
    expect(document.body.textContent).not.toMatch(/sh|ch/i);
  });

  it("русский и английский", () => {
    show("ru");
    expect(screen.getByRole("grid", { name: "сентябрь 2026" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Следующий месяц" })).toBeInTheDocument();
    expect(calendarWeekday(WEDNESDAY, "ru")).toBe("ср");
    expect(calendarWeekday(WEDNESDAY, "en")).toBe("We");
  });
});
