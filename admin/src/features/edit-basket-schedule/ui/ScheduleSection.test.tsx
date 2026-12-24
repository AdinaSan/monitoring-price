import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { currentTestAdminApi } from "@/test/api-double";
import { FIRST_PRICE_ID, KVI_ID } from "@/test/basket-ids";
import { WithBasket } from "@/test/baskets";
import { freezeToday, pickDate } from "@/test/calendar";
import { READ_ONLY_LOGIN, renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { ScheduleSection } from "./ScheduleSection";

const screenOf = (id: string, canEdit = true) => (
  <WithBasket id={id}>
    {(basket) => <ScheduleSection basket={basket} canEdit={canEdit} />}
  </WithBasket>
);
const saveButton = () => screen.findByRole("button", { name: t("baskets.schedule_save") });

describe("Сроки сбора", () => {
  beforeEach(() => freezeToday("2026-12-07T06:00:00Z"));
  afterEach(() => vi.useRealTimers());

  it("старое расписание по дню недели показано словами и сохраняется без изменений", async () => {
    const spy = vi.spyOn(currentTestAdminApi(), "putBasketSchedule");
    await renderSettingsScreen(screenOf(KVI_ID));
    expect(await screen.findByText(t("baskets.weekday_title"))).toBeInTheDocument();
    expect(await screen.findByText(/^С .+ по .+ включительно \(дней/)).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(screen.getByRole("switch"));
    await user.click(await saveButton());
    await waitFor(() =>
      expect(spy).toHaveBeenCalledWith(KVI_ID, {
        frequency: "week",
        start_weekday: 1,
        collection_days: 3,
        is_active: false,
      }),
    );
  });

  it("даты начала и окончания уходят в PUT /schedule, предпросмотр показывает сбор по датам", async () => {
    const spy = vi.spyOn(currentTestAdminApi(), "putBasketSchedule");
    await renderSettingsScreen(screenOf(FIRST_PRICE_ID));
    await saveButton();
    const user = userEvent.setup();
    await pickDate(user, t("baskets.f_start"), "14 декабря");
    await pickDate(user, t("baskets.f_end"), "18 декабря");
    expect(
      screen.getByText(/Сбор с 14 дек по 18 дек включительно, дней: 5\. Сбор будет один/),
    ).toBeInTheDocument();
    await user.click(await saveButton());
    await waitFor(() =>
      expect(spy).toHaveBeenCalledWith(FIRST_PRICE_ID, {
        frequency: "once",
        start_date: "2026-12-14",
        end_date: "2026-12-18",
        is_active: true,
      }),
    );
    expect(await screen.findByText(/^С 14 дек по 18 дек включительно/)).toBeInTheDocument();
  });

  it("без даты начала запрос не уходит: ошибка у поля", async () => {
    const spy = vi.spyOn(currentTestAdminApi(), "putBasketSchedule");
    await renderSettingsScreen(screenOf(FIRST_PRICE_ID));
    const user = userEvent.setup();
    await user.click(await saveButton());
    expect(await screen.findByText(t("baskets.err_start"))).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });

  it("корзина без сроков: предпросмотр сообщает, что мешает сбору", async () => {
    await renderSettingsScreen(screenOf(FIRST_PRICE_ID));
    expect(await screen.findByText(t("baskets.blocker_schedule_missing"))).toBeInTheDocument();
    expect(screen.getByText(t("baskets.blocker_no_active_version"))).toBeInTheDocument();
  });

  it("без права записи нет кнопки сохранения", async () => {
    await renderSettingsScreen(screenOf(KVI_ID, false), READ_ONLY_LOGIN);
    await screen.findByText(t("baskets.weekday_title"));
    expect(screen.queryByRole("button", { name: t("baskets.schedule_save") })).toBeNull();
  });
});
