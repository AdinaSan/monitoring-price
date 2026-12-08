import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { currentTestAdminApi } from "@/test/api-double";
import { ARCHIVED_ID, KVI_ID } from "@/test/basket-ids";
import { WithBasket } from "@/test/baskets";
import { READ_ONLY_LOGIN, renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { useMobileViewport } from "@/test/viewport";
import { RegionStoresSection } from "./RegionStoresSection";

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const TASHKENT = "г. Ташкент";
const SAMARKAND = "Самаркандская обл.";

const sectionOf = (id: string, canEdit = true) => (
  <WithBasket id={id}>
    {(basket) => <RegionStoresSection basket={basket} canEdit={canEdit} />}
  </WithBasket>
);

async function rowOf(region: string): Promise<HTMLElement> {
  const item = (await screen.findByText(region)).closest("li");
  if (!item) throw new Error(`row ${region} not found`);
  return item;
}

describe("Корзина: опорные магазины Korzinka по регионам", () => {
  it("показывает опорный магазин там, где он задан, и «РЦ из версии» там, где нет", async () => {
    await renderSettingsScreen(sectionOf(KVI_ID));
    const samarkand = await rowOf(SAMARKAND);
    expect(within(samarkand).getByText(/K201/)).toBeInTheDocument();
    const tashkent = await rowOf(TASHKENT);
    expect(within(tashkent).getByText(t("region_stores.none"))).toBeInTheDocument();
  });

  it("задаёт опорный магазин региона: выбор ограничен регионом, запрос уходит в API", async () => {
    useMobileViewport();
    const api = currentTestAdminApi();
    const set = vi.spyOn(api, "setBasketRegionStore");
    const ours = vi.spyOn(api, "listOurStores");
    await renderSettingsScreen(sectionOf(KVI_ID));
    const user = userEvent.setup();
    await user.click(
      await within(await rowOf(TASHKENT)).findByRole("button", { name: t("region_stores.set") }),
    );
    const dialog = await screen.findByRole("dialog");
    await waitFor(() =>
      expect(ours).toHaveBeenCalledWith(expect.objectContaining({ status: "active" })),
    );
    await user.click(
      await within(dialog).findByRole("button", { name: new RegExp(t("region_stores.f_store")) }),
    );
    expect(await screen.findByRole("option", { name: /K112/ })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /K201/ })).toBeNull();
    await user.click(screen.getByRole("option", { name: /K112/ }));
    await user.click(
      await screen.findByRole("button", { name: t("region_stores.save"), hidden: true }),
    );
    await waitFor(() => expect(set).toHaveBeenCalledTimes(1));
    expect(set.mock.calls[0]?.[2]).toBe((await api.listOurStores({ q: "K112" })).items[0]?.id);
    expect(await within(await rowOf(TASHKENT)).findByText(/K112/)).toBeInTheDocument();
  });

  it("сервер отклоняет магазин другого региона (STORE_PAIR_REGION_MISMATCH)", async () => {
    await renderSettingsScreen(sectionOf(KVI_ID));
    await rowOf(TASHKENT);
    const api = currentTestAdminApi();
    const tashkent = (await api.listRegionsAdmin("active")).find((r) => r.code === "UZ-TK");
    const k201 = (await api.listOurStores({ q: "K201" })).items[0];
    await expect(
      api.setBasketRegionStore(KVI_ID, tashkent?.id ?? "", k201?.id ?? ""),
    ).rejects.toMatchObject({ code: "STORE_PAIR_REGION_MISMATCH" });
  });

  it("снимает опорный магазин после подтверждения", async () => {
    const api = currentTestAdminApi();
    const remove = vi.spyOn(api, "removeBasketRegionStore");
    await renderSettingsScreen(sectionOf(KVI_ID));
    const user = userEvent.setup();
    const row = await rowOf(SAMARKAND);
    await user.click(
      within(row).getByRole("button", { name: t("region_stores.remove", { region: SAMARKAND }) }),
    );
    await user.click(await screen.findByRole("button", { name: t("region_stores.remove_action") }));
    await waitFor(() => expect(remove).toHaveBeenCalledTimes(1));
    expect(await api.listBasketRegionStores(KVI_ID)).toEqual([]);
  });

  it("только просмотр и архивная корзина: кнопок записи нет", async () => {
    await renderSettingsScreen(sectionOf(KVI_ID, false), READ_ONLY_LOGIN);
    await rowOf(SAMARKAND);
    expect(screen.queryByRole("button", { name: t("region_stores.change") })).toBeNull();
    expect(screen.queryByRole("button", { name: t("region_prices.open") })).toBeNull();
  });
});

describe("Корзина: загрузка цен региона файлом", () => {
  async function openUpload(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole("button", { name: t("region_prices.open") }));
    return screen.findByRole("dialog");
  }
  const pick = (user: ReturnType<typeof userEvent.setup>, name: string) =>
    user.upload(screen.getByTestId("xlsx-input"), new File(["data"], name, { type: XLSX }));

  it("записывает цены в действующую версию магазином региона по умолчанию и показывает итог", async () => {
    const send = vi.spyOn(currentTestAdminApi(), "importRegionPrices");
    await renderSettingsScreen(sectionOf(KVI_ID));
    const user = userEvent.setup();
    await openUpload(user);
    await user.upload(
      screen.getByTestId("xlsx-input"),
      new File(["data"], "samarkand.xlsx", { type: XLSX }),
    );
    expect(
      await screen.findByText(t("region_prices.done_title", { code: "K201" })),
    ).toBeInTheDocument();
    expect(send).toHaveBeenCalledTimes(1);
    const [basketId, versionId, file, storeId] = send.mock.calls[0] ?? [];
    expect(basketId).toBe(KVI_ID);
    expect(file?.name).toBe("samarkand.xlsx");
    expect(versionId).toBeTruthy();
    expect(storeId).toBeTruthy();
  });

  it("строки не из версии перечислены в «не записано»", async () => {
    await renderSettingsScreen(sectionOf(KVI_ID));
    const user = userEvent.setup();
    await openUpload(user);
    await pick(user, "skip.xlsx");
    expect(
      await screen.findByText(t("region_prices.skipped_title", { count: 2 })),
    ).toBeInTheDocument();
    expect(screen.getByText("101010102-00099")).toBeInTheDocument();
    expect(screen.getAllByText(t("region_prices.reason_not_in_version"))).toHaveLength(2);
  });

  it("ошибка в ячейке: показаны строка и колонка, файл не применён", async () => {
    await renderSettingsScreen(sectionOf(KVI_ID));
    const user = userEvent.setup();
    await openUpload(user);
    await pick(user, "error.xlsx");
    expect(
      await screen.findByText(
        t("region_prices.cell_error", { row: 3, column: "Розн цена Korzinka" }),
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(t("region_prices.cells_text"))).toBeInTheDocument();
    expect(screen.getByTestId("xlsx-input")).toBeInTheDocument();
  });

  it("архивная корзина без действующей версии не предлагает загрузку", async () => {
    await renderSettingsScreen(sectionOf(ARCHIVED_ID, false));
    await screen.findByText(t("region_stores.title"));
    expect(screen.queryByRole("button", { name: t("region_prices.open") })).toBeNull();
  });
});
