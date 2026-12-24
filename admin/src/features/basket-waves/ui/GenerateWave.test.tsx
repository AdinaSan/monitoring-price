import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { currentTestAdminApi } from "@/test/api-double";
import { FIRST_PRICE_ID, KVI_ID } from "@/test/basket-ids";
import { WithBasket } from "@/test/baskets";
import { freezeToday, pickDate } from "@/test/calendar";
import { READ_ONLY_LOGIN, renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { BasketWavesSection } from "./BasketWavesSection";

const screenOf = (id: string, canManage = true) => (
  <WithBasket id={id}>
    {(basket) => <BasketWavesSection basket={basket} canManage={canManage} />}
  </WithBasket>
);

describe("Волны корзины и «Создать волну сейчас»", () => {
  it("показывает последние волны только для чтения", async () => {
    await renderSettingsScreen(screenOf(KVI_ID));
    expect(await screen.findByText("Волна №49 · 2026")).toBeInTheDocument();
    expect(screen.getByText("Волна №48 · 2026")).toBeInTheDocument();
  });

  it("подтверждение объясняет идемпотентность; первый вызов создаёт волну, повторный — «волна уже есть»", async () => {
    const spy = vi.spyOn(currentTestAdminApi(), "generateWave");
    await renderSettingsScreen(screenOf(KVI_ID));
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: t("baskets.generate") }));
    let dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText(t("baskets.generate_text"))).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: t("baskets.generate_confirm") }));
    expect(await screen.findByText(/Волна №50 создана, заданий/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: t("baskets.generate") }));
    dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: t("baskets.generate_confirm") }));
    expect(
      await screen.findByText(t("baskets.generate_exists_text", { number: 50 })),
    ).toBeInTheDocument();
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it("корзина без активной версии: сервер отвечает BASKET_NO_ACTIVE_VERSION, окно остаётся открытым", async () => {
    await renderSettingsScreen(screenOf(FIRST_PRICE_ID));
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: t("baskets.generate") }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: t("baskets.generate_confirm") }));
    await waitFor(() => expect(screen.getByRole("alertdialog")).toBeInTheDocument());
    expect(screen.queryByText(/создана, заданий/)).toBeNull();
  });

  it("срок идущей волны меняется: новый последний день сбора уходит в PATCH", async () => {
    freezeToday("2026-12-01T06:00:00Z");
    const spy = vi.spyOn(currentTestAdminApi(), "updateWave");
    await renderSettingsScreen(screenOf(KVI_ID));
    const user = userEvent.setup();
    expect(await screen.findByText(/30 ноя – 2 дек/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: t("baskets.wave_end_change") }));
    const dialog = await screen.findByRole("dialog");
    await pickDate(user, t("baskets.f_end"), "5 декабря");
    await user.click(within(dialog).getByRole("button", { name: t("settings_common.save") }));
    await waitFor(() =>
      expect(spy).toHaveBeenCalledWith(expect.any(String), { end_date: "2026-12-05" }),
    );
    expect(await screen.findByText(/30 ноя – 5 дек/)).toBeInTheDocument();
    vi.useRealTimers();
  });

  it("без права записи кнопки создания волны нет", async () => {
    await renderSettingsScreen(screenOf(KVI_ID, false), READ_ONLY_LOGIN);
    await screen.findByText("Волна №49 · 2026");
    expect(screen.queryByRole("button", { name: t("baskets.generate") })).toBeNull();
  });
});
