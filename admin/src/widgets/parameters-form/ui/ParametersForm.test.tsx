import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { mockError } from "@/shared/api/mock/errors";
import { currentTestAdminApi } from "@/test/api-double";
import { READ_ONLY_LOGIN, renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { ParametersForm } from "./ParametersForm";

const deviationLabel = () => t("params.name_price_deviation_threshold_percent");
const reminderLabel = () => t("params.name_lock_reminder_minutes");
const digestLabel = () => t("params.name_thanks_digest_time");
const freeChoiceLabel = () => t("params.name_free_store_choice_enabled");
const contactEmailLabel = () => t("params.name_superadmin_contact_email");

/** У «i» то же имя, что у поля: ищем само поле. */
const FIELD = { selector: "input" };

/** Раскрывает раздел параметров: виден всегда один. */
const openSection = (name: string) =>
  userEvent.setup().click(screen.getByRole("button", { name: new RegExp(`^${name}`) }));

const saveButton = (label: string) =>
  screen.getByRole("button", { name: new RegExp(`${t("settings_common.save")}.*${label}`) });

describe("Параметры: ввод по типу значения", () => {
  it("число с единицей, время ЧЧ:ММ, переключатель и почта получают свой тип поля", async () => {
    await renderSettingsScreen(<ParametersForm />);
    const deviation = await screen.findByLabelText(deviationLabel(), FIELD);
    expect(deviation).toHaveValue("30");
    expect(deviation).toHaveAttribute("inputmode", "numeric");
    expect(
      within(deviation.closest("div")?.parentElement ?? document.body).getByText("%"),
    ).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: freeChoiceLabel() })).not.toBeChecked();
    await openSection(t("params.section_messages"));
    expect(screen.queryByLabelText(deviationLabel(), FIELD)).toBeNull();
    expect(screen.getByLabelText(digestLabel(), FIELD)).toHaveAttribute("type", "time");
    expect(screen.getByLabelText(digestLabel(), FIELD)).toHaveValue("19:00");
    await openSection(t("params.section_contacts"));
    expect(screen.getByLabelText(contactEmailLabel(), FIELD)).toHaveAttribute("type", "email");
  });

  it("«Сохранить» появляется, только когда значение изменили", async () => {
    await renderSettingsScreen(<ParametersForm />);
    const field = await screen.findByLabelText(deviationLabel(), FIELD);
    const save = { name: new RegExp(t("settings_common.save")) };
    expect(screen.queryByRole("button", save)).toBeNull();
    await userEvent.setup().type(field, "5");
    expect(screen.getAllByRole("button", save)).toHaveLength(1);
  });

  it("значение вне границ не уходит на сервер; допустимое сохраняется отдельным запросом по ключу", async () => {
    const update = vi.spyOn(currentTestAdminApi(), "updateParameter");
    await renderSettingsScreen(<ParametersForm />);
    const user = userEvent.setup();
    const field = await screen.findByLabelText(deviationLabel(), FIELD);
    await user.clear(field);
    await user.type(field, "0");
    await user.click(saveButton(deviationLabel()));
    expect(await screen.findByText(/не менее 1/)).toBeInTheDocument();
    expect(update).not.toHaveBeenCalled();

    await user.clear(field);
    await user.type(field, "40");
    await user.click(saveButton(deviationLabel()));
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith("price_deviation_threshold_percent", 40),
    );
  });

  it("422 PARAMETER_VALUE_INVALID: relation (напоминание ≥ таймаута) и below_min показываются по details.reason", async () => {
    const api = currentTestAdminApi();
    await renderSettingsScreen(<ParametersForm />);
    const user = userEvent.setup();
    const reminder = await screen.findByLabelText(reminderLabel(), FIELD);
    await user.clear(reminder);
    await user.type(reminder, "200");
    await user.click(saveButton(reminderLabel()));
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
    await user.click(saveButton(reminderLabel()));
    expect(await screen.findByText(/Меньше допустимого/)).toBeInTheDocument();
  });

  it("переключатель сохраняется сразу", async () => {
    const update = vi.spyOn(currentTestAdminApi(), "updateParameter");
    await renderSettingsScreen(<ParametersForm />);
    await userEvent.setup().click(await screen.findByRole("switch", { name: freeChoiceLabel() }));
    await waitFor(() => expect(update).toHaveBeenCalledWith("free_store_choice_enabled", true));
  });
});

describe("Параметры: только просмотр", () => {
  it("без settings.manage поля заблокированы, кнопок сохранения нет, есть пояснение", async () => {
    await renderSettingsScreen(<ParametersForm />, READ_ONLY_LOGIN);
    expect(await screen.findByLabelText(deviationLabel(), FIELD)).toBeDisabled();
    expect(screen.getByRole("switch", { name: freeChoiceLabel() })).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: new RegExp(t("settings_common.save")) }),
    ).toBeNull();
    expect(screen.getByText(t("settings_common.read_only"))).toBeInTheDocument();
  });
});
