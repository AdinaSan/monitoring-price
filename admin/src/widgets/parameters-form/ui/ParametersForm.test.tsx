import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { mockError } from "@/shared/api/mock/errors";
import { currentTestAdminApi } from "@/test/api-double";
import { READ_ONLY_LOGIN, renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { ParametersForm } from "./ParametersForm";

const DEVIATION = "Порог отклонения цены от прошлой";
const REMINDER = "Напоминание до автоосвобождения";
const DIGEST = "Время сводки благодарностей";
const FREE_CHOICE = "Свободный выбор маркетов";
const CONTACT_EMAIL = "Контакт суперадмина: почта";

const saveButton = (label: string) =>
  screen.getByRole("button", { name: new RegExp(`${t("settings_common.save")}.*${label}`) });

describe("Параметры: ввод по типу значения", () => {
  it("число с единицей, время ЧЧ:ММ, переключатель и почта получают свой тип поля", async () => {
    await renderSettingsScreen(<ParametersForm />);
    const deviation = await screen.findByLabelText(DEVIATION);
    expect(deviation).toHaveValue("30");
    expect(deviation).toHaveAttribute("inputmode", "numeric");
    expect(screen.getByLabelText(DIGEST)).toHaveAttribute("type", "time");
    expect(screen.getByLabelText(DIGEST)).toHaveValue("19:00");
    expect(screen.getByRole("switch", { name: FREE_CHOICE })).not.toBeChecked();
    expect(screen.getByLabelText(CONTACT_EMAIL)).toHaveAttribute("type", "email");
    expect(
      within(deviation.closest("div")?.parentElement ?? document.body).getByText("%"),
    ).toBeInTheDocument();
  });

  it("значение вне границ не уходит на сервер; допустимое сохраняется отдельным запросом по ключу", async () => {
    const update = vi.spyOn(currentTestAdminApi(), "updateParameter");
    await renderSettingsScreen(<ParametersForm />);
    const user = userEvent.setup();
    const field = await screen.findByLabelText(DEVIATION);
    await user.clear(field);
    await user.type(field, "0");
    await user.click(saveButton(DEVIATION));
    expect(await screen.findByText(/не менее 1/)).toBeInTheDocument();
    expect(update).not.toHaveBeenCalled();

    await user.clear(field);
    await user.type(field, "40");
    await user.click(saveButton(DEVIATION));
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith("price_deviation_threshold_percent", 40),
    );
  });

  it("422 PARAMETER_VALUE_INVALID: relation (напоминание ≥ таймаута) и below_min показываются по details.reason", async () => {
    const api = currentTestAdminApi();
    await renderSettingsScreen(<ParametersForm />);
    const user = userEvent.setup();
    const reminder = await screen.findByLabelText(REMINDER);
    await user.clear(reminder);
    await user.type(reminder, "200");
    await user.click(saveButton(REMINDER));
    expect(await screen.findByText(t("params.err_relation"))).toBeInTheDocument();

    vi.spyOn(api, "updateParameter").mockRejectedValueOnce(
      mockError(
        422,
        "PARAMETER_VALUE_INVALID",
        { ru: "x", uz: "x", en: "x" },
        { key: "lock_reminder_minutes", reason: "below_min" },
      ),
    );
    await user.clear(reminder);
    await user.type(reminder, "10");
    await user.click(saveButton(REMINDER));
    expect(await screen.findByText(/Меньше допустимого/)).toBeInTheDocument();
  });

  it("переключатель сохраняется сразу", async () => {
    const update = vi.spyOn(currentTestAdminApi(), "updateParameter");
    await renderSettingsScreen(<ParametersForm />);
    await userEvent.setup().click(await screen.findByRole("switch", { name: FREE_CHOICE }));
    await waitFor(() => expect(update).toHaveBeenCalledWith("free_store_choice_enabled", true));
  });
});

describe("Параметры: только просмотр", () => {
  it("без settings.manage поля заблокированы, кнопок сохранения нет, есть пояснение", async () => {
    await renderSettingsScreen(<ParametersForm />, READ_ONLY_LOGIN);
    expect(await screen.findByLabelText(DEVIATION)).toBeDisabled();
    expect(screen.getByRole("switch", { name: FREE_CHOICE })).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: new RegExp(t("settings_common.save")) }),
    ).toBeNull();
    expect(screen.getByText(t("settings_common.read_only"))).toBeInTheDocument();
  });
});
