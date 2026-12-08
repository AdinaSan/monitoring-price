import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { REGION_OPTIONS } from "../test/region-options";
import { renderUi } from "../test/render";
import { ResponsiveMultiSelect } from "./responsive-multi-select";

type RegionId = (typeof REGION_OPTIONS)[number]["value"];

/** Управляемое поле, как в форме: значение живёт снаружи, `onChange` — шпион. */
function Harness({
  initial = [],
  onChange,
}: {
  initial?: RegionId[];
  onChange: (value: RegionId[]) => void;
}) {
  const [value, setValue] = useState<RegionId[]>(initial);
  return (
    <ResponsiveMultiSelect
      title="Регионы"
      placeholder="Выберите регионы"
      options={REGION_OPTIONS}
      value={value}
      onValueChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
}

function setup(mode: "desktop" | "mobile" = "desktop", initial?: RegionId[]) {
  const onChange = vi.fn<(value: RegionId[]) => void>();
  renderUi(<Harness initial={initial} onChange={onChange} />, mode);
  return { onChange, user: userEvent.setup() };
}

describe("ResponsiveMultiSelect", () => {
  it("отмечает несколько пунктов, список остаётся открытым", async () => {
    const { user, onChange } = setup();
    await user.click(screen.getByRole("combobox", { name: /^Регионы/ }));
    await user.click(await screen.findByRole("option", { name: "Андижанская обл." }));
    await user.click(screen.getByRole("option", { name: "Бухарская обл." }));
    expect(onChange).toHaveBeenLastCalledWith(["andijan", "bukhara"]);
    expect(screen.getByRole("option", { name: "Андижанская обл." })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(screen.getByText("Выбрано: 2")).toBeInTheDocument();
  });

  it("поле: два чипа и «+N», крестик чипа убирает регион", async () => {
    const { user, onChange } = setup("desktop", ["andijan", "bukhara", "fergana", "navoi"]);
    expect(screen.getByText("Андижанская обл.")).toBeInTheDocument();
    expect(screen.getByText("Бухарская обл.")).toBeInTheDocument();
    expect(screen.queryByText("Ферганская обл.")).not.toBeInTheDocument();
    expect(screen.getByText("+2")).toBeInTheDocument();
    const trigger = screen.getByRole("combobox", { name: /^Регионы/ });
    expect(trigger).toHaveAccessibleName(
      "Регионы Андижанская обл., Бухарская обл., Ферганская обл., Навоийская обл.",
    );

    await user.click(screen.getByRole("button", { name: "Убрать Андижанская обл." }));
    expect(onChange).toHaveBeenLastCalledWith(["bukhara", "fergana", "navoi"]);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
  });

  it("«Выбрать все» отмечает только найденные, «Снять все» снимает их", async () => {
    const { user, onChange } = setup("desktop", ["tashkent-city"]);
    await user.click(screen.getByRole("combobox", { name: /^Регионы/ }));
    await user.type(await screen.findByPlaceholderText("Поиск"), "region");
    // «Region» есть в английских названиях шести регионов, в том числе не у Ташкента.
    const found = screen.getAllByRole("option");
    expect(found).toHaveLength(6);

    await user.click(screen.getByRole("button", { name: "Выбрать все" }));
    expect(onChange).toHaveBeenLastCalledWith([
      "tashkent-city",
      "andijan",
      "bukhara",
      "fergana",
      "jizzakh",
      "navoi",
      "khorezm",
    ]);
    await user.click(screen.getByRole("button", { name: "Снять все" }));
    expect(onChange).toHaveBeenLastCalledWith(["tashkent-city"]);
  });

  it("клавиатура: стрелки и Enter переключают пункт, Esc закрывает", async () => {
    const { user, onChange } = setup();
    const trigger = screen.getByRole("combobox", { name: /^Регионы/ });
    await user.click(trigger);
    const search = await screen.findByPlaceholderText("Поиск");
    expect(search).toHaveFocus();
    await user.keyboard("{ArrowDown}{Enter}");
    expect(onChange).toHaveBeenLastCalledWith(["andijan"]);
    await user.keyboard("{Enter}");
    expect(onChange).toHaveBeenLastCalledWith([]);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "false"));
  });

  it("пустой поиск: «Ничего не найдено», без «Выбрать все»", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("combobox", { name: /^Регионы/ }));
    await user.type(await screen.findByPlaceholderText("Поиск"), "Каракалп");
    expect(screen.getByText("Ничего не найдено")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Выбрать все" })).not.toBeInTheDocument();
  });

  it("на телефоне — шторка с поиском, счётчиком и «Готово»", async () => {
    const { user, onChange } = setup("mobile");
    expect(screen.queryByRole("combobox", { name: /^Регионы/ })).not.toBeInTheDocument();
    const trigger = screen.getByRole("button", { name: /^Регионы/ });
    await user.click(trigger);
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByRole("heading", { name: "Регионы" })).toBeInTheDocument();
    await user.type(within(sheet).getByPlaceholderText("Поиск"), "fargʼ");
    await user.click(within(sheet).getByRole("option", { name: "Ферганская обл." }));
    expect(onChange).toHaveBeenLastCalledWith(["fergana"]);
    expect(within(sheet).getAllByText("Выбрано: 1").length).toBeGreaterThan(0);
    await user.click(within(sheet).getByRole("button", { name: "Готово" }));
    await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "false"));
  });
});
