import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { currentTestAdminApi } from "@/test/api-double";
import { KVI_ID } from "@/test/basket-ids";
import { WithBasket } from "@/test/baskets";
import { READ_ONLY_LOGIN, renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { CompetitorsSection } from "./CompetitorsSection";

const screenOf = (canEdit = true) => (
  <WithBasket id={KVI_ID}>
    {(basket) => <CompetitorsSection basket={basket} canEdit={canEdit} />}
  </WithBasket>
);

describe("Конкуренты корзины", () => {
  it("добавление через поиск: найденная сеть добавляется, уже добавленных в списке выбора нет", async () => {
    const spy = vi.spyOn(currentTestAdminApi(), "addBasketCompetitor");
    await renderSettingsScreen(screenOf());
    const user = userEvent.setup();
    expect(await screen.findByText("Сеть А")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: t("baskets.competitor_add") }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByRole("button", { name: /Сеть Г/ })).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: /Сеть А/ })).toBeNull();
    await user.type(within(dialog).getByLabelText(t("baskets.competitor_search")), "Сеть Г");
    await user.click(await within(dialog).findByRole("button", { name: /Сеть Г/ }));
    await waitFor(() => expect(spy).toHaveBeenCalledWith(KVI_ID, expect.any(String)));
    expect(await screen.findByText("Сеть Г")).toBeInTheDocument();
  });

  it("удаление требует подтверждения и убирает сеть из списка", async () => {
    const spy = vi.spyOn(currentTestAdminApi(), "removeBasketCompetitor");
    await renderSettingsScreen(screenOf());
    const user = userEvent.setup();
    await screen.findByText("Сеть Б");
    await user.click(
      screen.getByRole("button", { name: t("baskets.competitor_remove", { name: "Сеть Б" }) }),
    );
    expect(spy).not.toHaveBeenCalled();
    const dialog = await screen.findByRole("alertdialog");
    await user.click(
      within(dialog).getByRole("button", {
        name: t("baskets.competitor_remove", { name: "Сеть Б" }),
      }),
    );
    await waitFor(() => expect(spy).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByText("Сеть Б")).toBeNull());
  });

  it("только просмотр: нет кнопок добавления и удаления", async () => {
    await renderSettingsScreen(screenOf(false), READ_ONLY_LOGIN);
    await screen.findByText("Сеть А");
    expect(screen.queryByRole("button", { name: t("baskets.competitor_add") })).toBeNull();
    expect(screen.queryByRole("button", { name: /Убрать/ })).toBeNull();
  });
});
