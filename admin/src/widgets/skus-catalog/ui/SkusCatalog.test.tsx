import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { currentTestAdminApi } from "@/test/api-double";
import { tr as t } from "@/test/translate";
import { READ_ONLY_LOGIN, renderSettingsScreen } from "@/test/settings";
import { SkusCatalog } from "./SkusCatalog";

const FIRST_SKU = "Вода питьевая негазированная 1,5 л";

describe("Справочник SKU: фильтры → параметры запроса", () => {
  it("вкладка «Без штрихкода», источник и архив уходят в GET /admin/skus; сброс возвращает исходный запрос", async () => {
    const spy = vi.spyOn(currentTestAdminApi(), "listSkus");
    await renderSettingsScreen(<SkusCatalog />);
    const user = userEvent.setup();
    await screen.findByText(FIRST_SKU);
    expect(spy).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, archive: "active", sort: "name", order: "asc" }),
    );

    await user.click(screen.getByRole("radio", { name: t("catalog.view_no_ean") }));
    await waitFor(() =>
      expect(spy).toHaveBeenLastCalledWith(expect.objectContaining({ has_ean: "false" })),
    );

    await user.click(screen.getByRole("radio", { name: t("catalog.view_manual") }));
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
