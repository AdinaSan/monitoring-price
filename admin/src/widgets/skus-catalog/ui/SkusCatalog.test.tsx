import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { currentTestAdminApi } from "@/test/api-double";
import { tr as t } from "@/test/translate";
import { READ_ONLY_LOGIN, renderSettingsScreen } from "@/test/settings";
import { SkusCatalog } from "./SkusCatalog";

const FIRST_SKU = "Вода питьевая негазированная 1,5 л";

describe("Справочник SKU: фильтры → параметры запроса", () => {
  it("«Фильтры»: выбранное уходит в GET /admin/skus и видно метками, метка снимает один фильтр", async () => {
    const spy = vi.spyOn(currentTestAdminApi(), "listSkus");
    await renderSettingsScreen(<SkusCatalog />);
    const user = userEvent.setup();
    await screen.findByText(FIRST_SKU);
    expect(spy).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, archive: "active", sort: "name", order: "asc" }),
    );
    expect(screen.queryByRole("combobox", { name: new RegExp(t("sku_sets.label")) })).toBeNull();

    await user.click(screen.getByRole("button", { name: t("filters.open") }));
    await user.click(screen.getByRole("checkbox", { name: t("catalog.only_no_ean") }));
    await waitFor(() =>
      expect(spy).toHaveBeenLastCalledWith(expect.objectContaining({ has_ean: "false" })),
    );
    await user.click(
      screen.getByRole("combobox", { name: new RegExp(t("catalog.filter_source")) }),
    );
    await user.click(await screen.findByRole("option", { name: t("catalog.source_manual") }));
    await waitFor(() =>
      expect(spy).toHaveBeenLastCalledWith(
        expect.objectContaining({ has_ean: "false", source: "manual" }),
      ),
    );
    expect(
      screen.getByRole("button", { name: t("filters.open_count", { n: 2 }) }),
    ).toBeInTheDocument();

    const chips = screen.getByRole("list", { name: t("filters.active") });
    await user.click(
      within(chips).getByRole("button", {
        name: t("filters.remove", { name: t("catalog.only_no_ean") }),
      }),
    );
    await waitFor(() => {
      const last = spy.mock.calls.at(-1)?.[0];
      expect(last).toMatchObject({ source: "manual" });
      expect(last).not.toHaveProperty("has_ean");
    });

    await user.type(screen.getByLabelText(t("catalog.search_label")), "рис");
    await waitFor(() =>
      expect(spy).toHaveBeenLastCalledWith(expect.objectContaining({ q: "рис" })),
    );
    expect(await screen.findByText("Рис девзира 1 кг")).toBeInTheDocument();
  });

  it("название товара открывает его карточку", async () => {
    await renderSettingsScreen(<SkusCatalog />);
    await userEvent.setup().click(await screen.findByRole("button", { name: FIRST_SKU }));
    expect(await screen.findByRole("dialog", { name: t("catalog.edit_title") })).toBeVisible();
  });

  it("поиск без совпадений — «Ничего не найдено» со сбросом фильтров", async () => {
    await renderSettingsScreen(<SkusCatalog />);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText(t("catalog.search_label")), "нет такого товара");
    expect(await screen.findByText(t("settings_common.empty_filtered_title"))).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: t("settings_common.reset_filters") }));
    expect(await screen.findByText(FIRST_SKU)).toBeInTheDocument();
  });
});

describe("Ручной SKU", () => {
  it("валидация: пустое наименование, фасовка без единицы и неверный формат штрихкода", async () => {
    await renderSettingsScreen(<SkusCatalog />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: t("catalog.add_manual") }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(t("catalog.f_pack_qty")), "500");
    await user.click(within(dialog).getByRole("button", { name: t("catalog.more_fields") }));
    await user.type(within(dialog).getByLabelText(t("catalog.f_ean")), "123");
    await user.click(within(dialog).getByRole("button", { name: t("catalog.create_submit") }));
    expect(await within(dialog).findByText(t("catalog.err_name_required"))).toBeInTheDocument();
    expect(within(dialog).getByText(t("catalog.err_pack_together"))).toBeInTheDocument();
    expect(within(dialog).getByText(t("catalog.err_ean_format"))).toBeInTheDocument();
  });

  it("ошибка сервера 422 по EAN подсвечивает поле штрихкода; после успеха показан код M-…", async () => {
    await renderSettingsScreen(<SkusCatalog />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: t("catalog.add_manual") }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(t("catalog.f_name")), "Тест-товар");
    await user.click(within(dialog).getByRole("button", { name: t("catalog.more_fields") }));
    await user.type(within(dialog).getByLabelText(t("catalog.f_ean")), "4780000000000");
    await user.click(within(dialog).getByRole("button", { name: t("catalog.create_submit") }));
    expect(await within(dialog).findByText(t("catalog.invalid_ean"))).toBeInTheDocument();

    await user.clear(within(dialog).getByLabelText(t("catalog.f_ean")));
    await user.type(within(dialog).getByLabelText(t("catalog.f_ean")), "4780000000014");
    await user.click(within(dialog).getByRole("button", { name: t("catalog.create_submit") }));
    expect(await within(dialog).findByText(/M-\d{6}/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: t("catalog.done") }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});

describe("Режим только просмотра", () => {
  it("без settings.manage нет кнопки добавления и меню действий", async () => {
    await renderSettingsScreen(<SkusCatalog />, READ_ONLY_LOGIN);
    await screen.findByText(FIRST_SKU);
    expect(screen.queryByRole("button", { name: t("catalog.add_manual") })).toBeNull();
    expect(
      screen.queryByRole("button", { name: new RegExp(t("settings_common.actions")) }),
    ).toBeNull();
  });
});
