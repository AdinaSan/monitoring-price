import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { mockOperatorId } from "@/shared/api/mock/operators-seed";
import { currentTestAdminApi } from "@/test/api-double";
import { KVI_ID } from "@/test/basket-ids";
import { WithBasket } from "@/test/baskets";
import { renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { useMobileViewport } from "@/test/viewport";
import { StoresSection } from "./StoresSection";

const STORE = "Сеть А · Чиланзар";

describe("Кто собирает маркет корзины", () => {
  it("показывает оператора корзины; закреплённый из меню маркета заменяет его", async () => {
    useMobileViewport();
    const spy = vi.spyOn(currentTestAdminApi(), "putStoreAssignment");
    await renderSettingsScreen(
      <WithBasket id={KVI_ID}>{(basket) => <StoresSection basket={basket} canEdit />}</WithBasket>,
    );
    expect((await screen.findAllByText("Кто собирает: Азиз Каримов")).length).toBeGreaterThan(0);

    const user = userEvent.setup();
    await user.click(
      screen.getByRole("button", { name: `${t("settings_common.actions")}: ${STORE}` }),
    );
    await user.click(await screen.findByRole("button", { name: t("baskets.pin_operator") }));
    const dialog = await screen.findByRole("dialog", {
      name: t("baskets.pin_title", { name: STORE }),
    });
    await user.click(
      await within(dialog).findByRole("button", { name: new RegExp(t("baskets.pin_field")) }),
    );
    await user.click(await screen.findByRole("option", { name: /Дилноза Юсупова/ }));
    await user.click(
      await screen.findByRole("button", { name: t("settings_common.save"), hidden: true }),
    );
    await waitFor(() =>
      expect(spy).toHaveBeenCalledWith(expect.any(String), {
        operator_id: mockOperatorId(1),
        apply_to_active_waves: true,
      }),
    );
    expect(
      await screen.findByText("Кто собирает: Дилноза Юсупова (закреплён за маркетом)"),
    ).toBeInTheDocument();
  });
});
