import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import type { EmptyReason } from "../model/empty-state";
import { WidgetEmpty } from "./WidgetEmpty";

const CASES: readonly [EmptyReason, string][] = [
  ["needs_sku", "Не выбран товар"],
  ["no_collections", "По этим фильтрам нет сборов"],
  ["no_prices", "Цены за этот период ещё не внесены"],
  ["no_selection_data", "По этим фильтрам нет цен"],
  ["no_earlier_collection", "Нужны два сбора с ценами, сейчас один"],
  ["no_common_prices", "Нечего сравнивать"],
  ["no_price_rise", "Подорожавших товаров нет"],
  ["no_visits", "Операторы ещё не начали сбор"],
  ["no_access", "Нет доступа к этому региону"],
];

describe("пустой виджет: причина и следующий шаг", () => {
  it.each(CASES)("%s", (reason, title) => {
    renderWithProviders(<WidgetEmpty reason={reason} onOpenSettings={vi.fn()} />);
    expect(screen.getByText(title)).toBeInTheDocument();
    // Пока ждём операторов, настройки не помогут.
    expect(screen.queryAllByRole("button")).toHaveLength(reason === "no_visits" ? 0 : 1);
  });

  it("«Выберите товар» — кнопка, открывающая настройки", async () => {
    const open = vi.fn();
    renderWithProviders(<WidgetEmpty reason="needs_sku" onOpenSettings={open} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Выберите товар" }));
    expect(open).toHaveBeenCalledOnce();
  });

  it("в предпросмотре без кнопки: настройки уже на экране", () => {
    renderWithProviders(<WidgetEmpty reason="needs_sku" />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("Выберите его в настройках ниже.")).toBeInTheDocument();
  });

  it("сравнение с месяцем объясняется иначе", () => {
    renderWithProviders(<WidgetEmpty reason="no_earlier_collection" compare="month" />);
    expect(screen.getByText("Нет сбора с ценами месяц назад")).toBeInTheDocument();
  });
});
