import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { currentTestAdminApi } from "@/test/api-double";
import { FIRST_PRICE_ID, KVI_ID } from "@/test/basket-ids";
import { WithBasket } from "@/test/baskets";
import { READ_ONLY_LOGIN, renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { useMobileViewport } from "@/test/viewport";
import { ScheduleSection } from "./ScheduleSection";

const screenOf = (id: string, canEdit = true) => (
  <WithBasket id={id}>
    {(basket) => <ScheduleSection basket={basket} canEdit={canEdit} />}
  </WithBasket>
);

describe("Расписание корзины", () => {
  it("показывает сохранённые частоту, день и срок и предпросмотр следующей волны из API", async () => {
    await renderSettingsScreen(screenOf(KVI_ID));
    expect(await screen.findByRole("radio", { name: t("baskets.freq_week") })).toBeChecked();
    expect(screen.getByLabelText(t("baskets.f_days"))).toHaveValue("3");
    expect(await screen.findByText(/Волна №50/)).toBeInTheDocument();
    expect(screen.getByText(t("baskets.rule_next_wave"))).toBeInTheDocument();
  });

  it("частота, день старта и срок сбора уходят в PUT /schedule; пустой срок не передаётся", async () => {
    useMobileViewport();
    const spy = vi.spyOn(currentTestAdminApi(), "putBasketSchedule");
    await renderSettingsScreen(screenOf(FIRST_PRICE_ID));
    const user = userEvent.setup();
    await screen.findByRole("radio", { name: t("baskets.freq_month") });
    await user.click(screen.getByRole("radio", { name: t("baskets.freq_month") }));
    await user.click(screen.getByRole("button", { name: new RegExp(t("baskets.f_weekday")) }));
    await user.click(await screen.findByRole("radio", { name: t("baskets.weekday_3") }));
    await user.click(
      await screen.findByRole("button", { name: t("baskets.schedule_save"), hidden: true }),
    );
    await waitFor(() =>
      expect(spy).toHaveBeenCalledWith(FIRST_PRICE_ID, {
        frequency: "month",
        start_weekday: 3,
        is_active: true,
      }),
    );
    expect(await screen.findByText(/Волна №/)).toBeInTheDocument();
  });

  it("срок сбора вне 1–31 не отправляется: ошибка у поля", async () => {
    const spy = vi.spyOn(currentTestAdminApi(), "putBasketSchedule");
    await renderSettingsScreen(screenOf(KVI_ID));
    const user = userEvent.setup();
    const days = await screen.findByLabelText(t("baskets.f_days"));
    await user.clear(days);
    await user.type(days, "40");
    await user.click(screen.getByRole("button", { name: t("baskets.schedule_save") }));
    expect(await screen.findByText(t("baskets.err_days"))).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });

  it("корзина без расписания: предпросмотр сообщает, что мешает волне", async () => {
    await renderSettingsScreen(screenOf(FIRST_PRICE_ID));
    expect(await screen.findByText(t("baskets.blocker_schedule_missing"))).toBeInTheDocument();
    expect(screen.getByText(t("baskets.blocker_no_active_version"))).toBeInTheDocument();
  });

  it("без права записи нет кнопки сохранения", async () => {
    await renderSettingsScreen(screenOf(KVI_ID, false), READ_ONLY_LOGIN);
    await screen.findByRole("radio", { name: t("baskets.freq_week") });
    expect(screen.queryByRole("button", { name: t("baskets.schedule_save") })).toBeNull();
  });
});
