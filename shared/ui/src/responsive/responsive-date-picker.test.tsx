import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { formatDate } from "../lib/locales";
import { renderUi } from "../test/render";
import { ResponsiveDatePicker } from "./responsive-date-picker";

const NEW_YEAR_EVE = new Date(2026, 11, 30);

describe("ResponsiveDatePicker на телефоне", () => {
  it("при открытии шторки убирает фокус с поля ввода, чтобы клавиатура не закрыла календарь", async () => {
    renderUi(
      <>
        <input aria-label="Цена" />
        <ResponsiveDatePicker
          locale="ru"
          title="Акция до"
          placeholder="Выберите дату"
          value={undefined}
          onChange={vi.fn()}
        />
      </>,
      "mobile",
    );
    const price = screen.getByRole("textbox", { name: "Цена" });
    price.focus();
    expect(price).toHaveFocus();

    // На iPhone нажатие на кнопку фокус не переносит — как `fireEvent.click`.
    fireEvent.click(screen.getByRole("button", { name: /Акция до/ }));

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    await waitFor(() => expect(price).not.toHaveFocus());
  });

  it("выбранный день попадает в поле, шторка закрывается", async () => {
    const onChange = vi.fn();
    renderUi(
      <ResponsiveDatePicker
        locale="ru"
        title="Акция до"
        placeholder="Выберите дату"
        value={undefined}
        defaultMonth={NEW_YEAR_EVE}
        onChange={onChange}
      />,
      "mobile",
    );
    fireEvent.click(screen.getByRole("button", { name: /Акция до/ }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(screen.getByRole("button", { name: /30 декабря/ }));
    expect(onChange).toHaveBeenCalledWith(NEW_YEAR_EVE);
    // В jsdom анимация закрытия не завершается: смотрим состояние, а не удаление из DOM.
    await waitFor(() => expect(dialog).toHaveAttribute("data-state", "closed"));
  });
});

describe("formatDate", () => {
  it("узбекская дата не зависит от Intl браузера", () => {
    expect(formatDate(NEW_YEAR_EVE, "uz")).toBe("30-dek, 2026");
  });
});
