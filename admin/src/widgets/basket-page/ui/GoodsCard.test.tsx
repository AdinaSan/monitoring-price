import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MOCK_PASSWORD } from "@/shared/api/mock/seed";
import { currentTestAdminApi } from "@/test/api-double";
import { WithBasket } from "@/test/baskets";
import { renderSettingsScreen, SUPER_LOGIN } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { BasketPage } from "./BasketPage";

/** Корзина из набора KVI, созданная через API, как это делает мастер. */
async function setupKviBasket(): Promise<string> {
  const api = currentTestAdminApi();
  await api.login({ login: SUPER_LOGIN, password: MOCK_PASSWORD, remember: false });
  const basket = await api.setupBasket({
    name: "Набор",
    kind: "regular",
    composition: { composition: "set", set_code: "kvi" },
    region_stores: [],
  });
  return basket.id;
}

const open = async (id: string) => {
  await renderSettingsScreen(
    <WithBasket id={id}>{(basket) => <BasketPage basket={basket} />}</WithBasket>,
  );
  return screen.findByRole("region", { name: t("basket_wizard.title_what") });
};

describe("Карточка «Что проверяем»", () => {
  it("набор: сколько SKU, каких данных не хватает, история состава свёрнута", async () => {
    const id = await setupKviBasket();
    const { counts } = await currentTestAdminApi().getBasketComposition(id);
    const card = await open(id);
    await waitFor(() =>
      expect(card).toHaveTextContent(new RegExp(`Набор KVI.*${String(counts?.skus)} SKU`)),
    );
    expect(await within(card).findByText(t("basket_wizard.missing_text"))).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: t("baskets.versions_title") })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: t("basket_wizard.history") }));
    expect(
      await screen.findByRole("region", { name: t("baskets.versions_title") }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: t("baskets.upload_version") })).toBeNull();
  });

  it("SKU добавили в набор: видно, что изменится, и состав обновляется кнопкой", async () => {
    const id = await setupKviBasket();
    const api = currentTestAdminApi();
    const { items } = await api.listSkus({ set: "none", page_size: 1 });
    await api.updateSku(items[0]?.id ?? "", { sets: ["kvi"] });
    const card = await open(id);
    expect(
      await within(card).findByText(t("basket_wizard.pending", { changes: "+1" })),
    ).toBeInTheDocument();
    await userEvent.click(within(card).getByRole("button", { name: t("basket_wizard.refresh") }));
    await waitFor(() =>
      expect(within(card).queryByText(t("basket_wizard.pending", { changes: "+1" }))).toBeNull(),
    );
  });

  it("«Изменить состав»: другой набор уходит в PUT /composition", async () => {
    const id = await setupKviBasket();
    const spy = vi.spyOn(currentTestAdminApi(), "putBasketComposition");
    const card = await open(id);
    const user = userEvent.setup();
    await user.click(
      within(card).getByRole("button", { name: new RegExp(t("basket_wizard.change_goods")) }),
    );
    const dialog = await screen.findByRole("dialog");
    const kvi = await within(dialog).findByRole("button", { name: t("sku_sets.name_kvi") });
    expect(kvi).toHaveAttribute("aria-pressed", "true");
    await user.click(within(dialog).getByRole("button", { name: t("sku_sets.name_top") }));
    await user.click(within(dialog).getByRole("button", { name: t("settings_common.save") }));
    await waitFor(() =>
      expect(spy).toHaveBeenCalledWith(id, { composition: "set", set_code: "top" }),
    );
    await waitFor(() => expect(card).toHaveTextContent(/Набор TOP/));
  });
});
