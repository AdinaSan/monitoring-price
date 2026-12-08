import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { REGION_OPTIONS, SHORT_OPTIONS } from "../test/region-options";
import { renderUi } from "../test/render";
import { ResponsiveSelect } from "./responsive-select";

function renderRegions(mode: "desktop" | "mobile" = "desktop", value?: string) {
  const onValueChange = vi.fn();
  renderUi(
    <ResponsiveSelect
      title="Регион"
      placeholder="Выберите регион"
      options={REGION_OPTIONS}
      value={REGION_OPTIONS.find((option) => option.value === value)?.value}
      onValueChange={onValueChange}
    />,
    mode,
  );
  return { onValueChange, user: userEvent.setup() };
}

describe("ResponsiveSelect с поиском", () => {
  it("короткий список остаётся обычным Select без поля поиска", async () => {
    const user = userEvent.setup();
    renderUi(<ResponsiveSelect title="Статус" placeholder="Любой" options={SHORT_OPTIONS} />);
    await user.click(screen.getByRole("combobox", { name: /^Статус/ }));
    expect(await screen.findByRole("option", { name: "Архив" })).toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Поиск")).not.toBeInTheDocument();
  });

  it("длинный список: поиск в фокусе, фильтр без регистра и по другим языкам", async () => {
    const { user } = renderRegions();
    await user.click(screen.getByRole("combobox", { name: /^Регион/ }));
    const search = await screen.findByPlaceholderText("Поиск");
    expect(search).toHaveFocus();
    expect(screen.getAllByRole("option")).toHaveLength(REGION_OPTIONS.length);

    await user.type(search, "ФЕРГ");
    expect(screen.getAllByRole("option")).toHaveLength(1);
    expect(screen.getByRole("option", { name: "Ферганская обл." })).toBeInTheDocument();

    await user.clear(search);
    await user.type(search, "xorazm");
    expect(screen.getByRole("option", { name: "Хорезмская обл." })).toBeInTheDocument();
    expect(screen.getAllByRole("option")).toHaveLength(1);
  });

  it("пустой результат показывает «Ничего не найдено»", async () => {
    const { user } = renderRegions();
    await user.click(screen.getByRole("combobox", { name: /^Регион/ }));
    await user.type(await screen.findByPlaceholderText("Поиск"), "кашкад");
    expect(screen.queryAllByRole("option")).toHaveLength(0);
    expect(screen.getByText("Ничего не найдено")).toBeInTheDocument();
  });

  it("клавиатура: стрелка вниз и Enter выбирают пункт и закрывают список", async () => {
    const { user, onValueChange } = renderRegions();
    const trigger = screen.getByRole("combobox", { name: /^Регион/ });
    await user.click(trigger);
    await screen.findByPlaceholderText("Поиск");
    await user.keyboard("{ArrowDown}{Enter}");
    expect(onValueChange).toHaveBeenCalledWith("andijan");
    expect(screen.queryByPlaceholderText("Поиск")).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("выбранный пункт отмечен и подсвечен при открытии", async () => {
    const { user } = renderRegions("desktop", "samarkand");
    expect(screen.getByRole("combobox", { name: /Самаркандская обл\./ })).toBeInTheDocument();
    await user.click(screen.getByRole("combobox", { name: /^Регион/ }));
    const option = await screen.findByRole("option", { name: "Самаркандская обл." });
    expect(option).toHaveAttribute("aria-checked", "true");
    expect(option).toHaveAttribute("aria-selected", "true");
  });

  it("на телефоне — шторка с заголовком и поиском; выбор закрывает её", async () => {
    const { user, onValueChange } = renderRegions("mobile");
    expect(screen.queryByRole("combobox", { name: /^Регион/ })).not.toBeInTheDocument();
    const trigger = screen.getByRole("button", { name: /^Регион/ });
    await user.click(trigger);
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByRole("heading", { name: "Регион" })).toBeInTheDocument();
    await user.type(within(sheet).getByPlaceholderText("Поиск"), "samarq");
    await user.click(within(sheet).getByRole("option", { name: "Самаркандская обл." }));
    expect(onValueChange).toHaveBeenCalledWith("samarkand");
    await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "false"));
  });

  it("searchable={false} оставляет длинный список без поиска", async () => {
    const user = userEvent.setup();
    renderUi(
      <ResponsiveSelect
        title="Регион"
        placeholder="Выберите регион"
        options={REGION_OPTIONS}
        searchable={false}
      />,
    );
    await user.click(screen.getByRole("combobox", { name: /^Регион/ }));
    expect(await screen.findByRole("option", { name: "г. Ташкент" })).toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Поиск")).not.toBeInTheDocument();
  });
});
