import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockOperatorId } from "@/shared/api/mock/operators-seed";
import { currentTestAdminApi } from "@/test/api-double";
import { freezeToday, pickDate } from "@/test/calendar";
import { renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { BasketsList } from "./BasketsList";

async function openForm() {
  await renderSettingsScreen(<BasketsList />);
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: t("baskets.add") }));
  const dialog = await screen.findByRole("dialog");
  await user.type(within(dialog).getByLabelText(t("baskets.f_code")), "NEW");
  await user.type(within(dialog).getByLabelText(t("baskets.f_name")), "Новая");
  const submit = () =>
    user.click(within(dialog).getByRole("button", { name: t("baskets.create_submit") }));
  return { user, dialog, submit };
}

describe("Новая корзина: операторы и сроки сразу при создании", () => {
  beforeEach(() => freezeToday("2026-12-07T06:00:00Z"));
  afterEach(() => vi.useRealTimers());

  it("выбранные операторы и даты уходят одним запросом", async () => {
    const spy = vi.spyOn(currentTestAdminApi(), "createBasket");
    const { user, dialog, submit } = await openForm();
    await user.click(
      await within(dialog).findByRole("combobox", {
        name: new RegExp(`^${t("baskets.f_operators")}`),
      }),
    );
    await user.click(await screen.findByRole("option", { name: /Азиз Каримов/ }));
    await user.click(await screen.findByRole("option", { name: /Мадина Хасанова/ }));
    await user.keyboard("{Escape}");
    await pickDate(user, t("baskets.f_start"), "14 декабря");
    await pickDate(user, t("baskets.f_end"), "16 декабря");
    await submit();
    await waitFor(() =>
      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({
          code: "NEW",
          operator_ids: [mockOperatorId(0), mockOperatorId(5)],
          schedule: {
            frequency: "once",
            start_date: "2026-12-14",
            end_date: "2026-12-16",
            is_active: true,
          },
        }),
      ),
    );
  });

  it("операторов и сроки можно оставить на потом", async () => {
    const spy = vi.spyOn(currentTestAdminApi(), "createBasket");
    const { submit } = await openForm();
    await submit();
    await waitFor(() =>
      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({ operator_ids: [], schedule: undefined }),
      ),
    );
  });

  it("начало без окончания — ошибка у поля, запрос не уходит", async () => {
    const spy = vi.spyOn(currentTestAdminApi(), "createBasket");
    const { user, submit } = await openForm();
    await pickDate(user, t("baskets.f_start"), "14 декабря");
    await submit();
    expect(await screen.findByText(t("baskets.err_end"))).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });
});
