import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { mockOperatorId } from "@/shared/api/mock/operators-seed";
import { currentTestAdminApi } from "@/test/api-double";
import { FIRST_PRICE_ID, KVI_ID } from "@/test/basket-ids";
import { WithBasket } from "@/test/baskets";
import { READ_ONLY_LOGIN, renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { BasketOperatorsSection } from "./BasketOperatorsSection";

const screenOf = (id: string, canEdit = true) => (
  <WithBasket id={id}>
    {(basket) => <BasketOperatorsSection basket={basket} canEdit={canEdit} />}
  </WithBasket>
);

describe("Операторы корзины", () => {
  it("показывает назначенных операторов и сколько маркетов в их регионах", async () => {
    await renderSettingsScreen(screenOf(KVI_ID));
    expect(await screen.findByRole("link", { name: "Азиз Каримов" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Мадина Хасанова" })).toBeInTheDocument();
    expect(screen.getAllByText(/маркетов в его регионах: \d/).length).toBe(2);
  });

  it("в пустой корзине оператора назначают прямо из раздела", async () => {
    const spy = vi.spyOn(currentTestAdminApi(), "putBasketOperators");
    await renderSettingsScreen(screenOf(FIRST_PRICE_ID));
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: t("baskets.operators_assign") }));
    const dialog = await screen.findByRole("dialog");
    await user.click(
      await within(dialog).findByRole("combobox", {
        name: new RegExp(`^${t("baskets.f_operators")}`),
      }),
    );
    await user.click(await screen.findByRole("option", { name: /Дилноза Юсупова/ }));
    await user.keyboard("{Escape}");
    await user.click(within(dialog).getByRole("button", { name: t("settings_common.save") }));
    await waitFor(() =>
      expect(spy).toHaveBeenCalledWith(FIRST_PRICE_ID, {
        operator_ids: [mockOperatorId(1)],
        apply_to_active_waves: true,
      }),
    );
    expect(await screen.findByRole("link", { name: "Дилноза Юсупова" })).toBeInTheDocument();
  });

  it("без права записи состав виден, кнопки нет", async () => {
    await renderSettingsScreen(screenOf(KVI_ID, false), READ_ONLY_LOGIN);
    await screen.findByRole("link", { name: "Азиз Каримов" });
    expect(screen.queryByRole("button", { name: t("baskets.operators_change") })).toBeNull();
  });
});
