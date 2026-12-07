import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { currentTestAdminApi } from "@/test/api-double";
import { READ_ONLY_LOGIN, renderSettingsScreen, SUPER_LOGIN } from "@/test/settings";
import { signIn } from "@/test/sign-in";
import { tr as t } from "@/test/translate";
import { useMobileViewport } from "@/test/viewport";
import { NotificationTemplatesPanel } from "./NotificationTemplatesPanel";

const eventName = (event: "invite" | "new_task" | "row_returned" | "export_ready") =>
  t(`notif_templates.events.${event}.name`);

const checkbox = (name: string) => screen.findByRole("checkbox", { name });

describe("Уведомления Telegram: список", () => {
  it("показывает события, а «Приглашение» выключить нельзя", async () => {
    await renderSettingsScreen(<NotificationTemplatesPanel channel="telegram" />);
    expect(await checkbox(eventName("new_task"))).toBeChecked();
    expect(screen.getAllByRole("checkbox")).toHaveLength(7);
    expect(await checkbox(eventName("invite"))).toBeDisabled();
  });

  it("переключатель отправляет is_enabled и остаётся выключенным", async () => {
    const update = vi.spyOn(currentTestAdminApi(), "updateNotificationTemplate");
    await renderSettingsScreen(<NotificationTemplatesPanel channel="telegram" />);
    const user = userEvent.setup();
    await user.click(await checkbox(eventName("new_task")));
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith("telegram", "new_task", { is_enabled: false }),
    );
    await waitFor(() =>
      expect(screen.getByRole("checkbox", { name: eventName("new_task") })).not.toBeChecked(),
    );
  });

  it("при ошибке сервера переключатель сначала меняется, затем возвращается назад", async () => {
    let fail: (reason: Error) => void = () => undefined;
    vi.spyOn(currentTestAdminApi(), "updateNotificationTemplate").mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          fail = reject;
        }),
    );
    await renderSettingsScreen(<NotificationTemplatesPanel channel="telegram" />);
    const user = userEvent.setup();
    const box = await checkbox(eventName("new_task"));
    await user.click(box);
    await waitFor(() => expect(box).not.toBeChecked());
    fail(new Error("fail"));
    await waitFor(() => expect(box).toBeChecked());
  });

  it("«Показать» выводит пример с подставленными значениями и кнопкой", async () => {
    await renderSettingsScreen(<NotificationTemplatesPanel channel="telegram" />);
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", {
        name: `${t("notif_templates.show")}: ${eventName("row_returned")}`,
      }),
    );
    expect(
      await screen.findByText(/Вернули на доработку 2 строки в «Сеть Б · Юнусабад»\./),
    ).toBeInTheDocument();
    expect(screen.getByText("Открыть")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "English" }));
    expect(
      screen.getByText(/2 rows in “Сеть Б · Юнусабад” returned for rework\./),
    ).toBeInTheDocument();
  });

  it("без права settings.manage: переключатели заблокированы, правки нет", async () => {
    await renderSettingsScreen(<NotificationTemplatesPanel channel="telegram" />, READ_ONLY_LOGIN);
    expect(await checkbox(eventName("new_task"))).toBeDisabled();
    expect(screen.queryByRole("button", { name: t("notif_templates.edit") })).toBeNull();
  });
});

describe("Письма офису", () => {
  it("предпросмотр письма: тема и текст, без кнопки", async () => {
    await renderSettingsScreen(<NotificationTemplatesPanel channel="email" />);
    expect(await screen.findByText("Ждут проверки: маркетов 3, строк 214")).toBeInTheDocument();
    expect(screen.getAllByRole("checkbox")).toHaveLength(4);
  });
});

describe("Изменение текста", () => {
  it("ошибки сервера показываются под нужным полем и переключают язык", async () => {
    await renderSettingsScreen(<NotificationTemplatesPanel channel="telegram" />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: t("notif_templates.edit") }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Oʻzbekcha" }));
    const uz = within(dialog).getByLabelText(t("notif_templates.f_body", { language: "UZ" }));
    await user.clear(uz);
    await user.click(uz);
    await user.paste("Salom {{foo}}");
    await user.click(within(dialog).getByRole("button", { name: "Русский" }));
    await user.click(within(dialog).getByRole("button", { name: t("actions.save") }));
    expect(
      await within(dialog).findByText(t("notif_templates.err_unknown_variable")),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: /Oʻzbekcha/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(uz).toBeVisible();
  });

  it("чип вставляет {{переменную}} на место курсора", async () => {
    await renderSettingsScreen(<NotificationTemplatesPanel channel="telegram" />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: t("notif_templates.edit") }));
    const dialog = await screen.findByRole("dialog");
    const ru = within(dialog).getByLabelText(t("notif_templates.f_body", { language: "RU" }));
    if (!(ru instanceof HTMLTextAreaElement))
      throw new Error("Текст сообщения — многострочное поле");
    await user.clear(ru);
    await user.click(ru);
    await user.paste("AB");
    ru.setSelectionRange(1, 1);
    await user.click(within(dialog).getByRole("button", { name: "{{link}}" }));
    await waitFor(() => expect(ru).toHaveValue("A{{link}}B"));
  });

  it("успешное сохранение обновляет пример и показывает «Вернуть стандартный текст»", async () => {
    const update = vi.spyOn(currentTestAdminApi(), "updateNotificationTemplate");
    await renderSettingsScreen(<NotificationTemplatesPanel channel="telegram" />);
    const user = userEvent.setup();
    expect(screen.queryByRole("button", { name: t("notif_templates.reset") })).toBeNull();
    await user.click(await screen.findByRole("button", { name: t("notif_templates.edit") }));
    const dialog = await screen.findByRole("dialog");
    const ru = within(dialog).getByLabelText(t("notif_templates.f_body", { language: "RU" }));
    await user.clear(ru);
    await user.type(ru, "Новый текст");
    await user.click(within(dialog).getByRole("button", { name: t("actions.save") }));
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("Новый текст")).toBeInTheDocument();
    expect(
      await screen.findByRole("button", { name: t("notif_templates.reset") }),
    ).toBeInTheDocument();
  });

  it("на телефоне окно правки открывается шторкой", async () => {
    useMobileViewport();
    await renderSettingsScreen(<NotificationTemplatesPanel channel="telegram" />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: t("notif_templates.edit") }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });
});

describe("Возврат стандартного текста", () => {
  it("подтверждение возвращает исходный текст и прячет кнопку сброса", async () => {
    const api = currentTestAdminApi();
    await signIn(SUPER_LOGIN);
    await api.updateNotificationTemplate("telegram", "invite", {
      body: { ru: "Свой текст", uz: "Oʻz matn", en: "Own text" },
    });
    const reset = vi.spyOn(api, "resetNotificationTemplate");
    await renderSettingsScreen(<NotificationTemplatesPanel channel="telegram" />);
    const user = userEvent.setup();
    expect(await screen.findByText("Свой текст")).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: t("notif_templates.reset") }));
    const confirm = await screen.findByRole("alertdialog");
    await user.click(
      within(confirm).getByRole("button", { name: t("notif_templates.reset_confirm") }),
    );
    await waitFor(() => expect(reset).toHaveBeenCalledWith("telegram", "invite"));
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: t("notif_templates.reset") })).toBeNull(),
    );
    expect(await screen.findByText(/Korzinka: вас пригласили/)).toBeInTheDocument();
  });
});
