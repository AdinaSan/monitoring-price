import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { currentTestAdminApi } from "@/test/api-double";
import { mockError } from "@/shared/api/mock/errors";
import { i18n } from "@/shared/i18n";
import { AZIZ_ID, renderOperators, TASHKENT_ID } from "@/test/operators";
import { signIn } from "@/test/sign-in";

const AZIZ = "Азиз Каримов";
const SHAHZOD = "Шахзод Рахимов";
const NODIRA = "Нодира Ахмедова";
const NEW_NAME = "Тест Оператор";

const menuButton = (name: string) =>
  screen.findByRole("button", { name: `${i18n.t("operators.actions")}: ${name}` });

async function fillCreateForm(user: ReturnType<typeof userEvent.setup>, phone: string) {
  await user.click(await screen.findByRole("button", { name: i18n.t("operators.add") }));
  const dialog = await screen.findByRole("dialog");
  await user.type(within(dialog).getByLabelText(i18n.t("operators.full_name")), NEW_NAME);
  await user.type(within(dialog).getByLabelText(i18n.t("operators.phone")), phone);
  return dialog;
}

afterEach(() => {
  Reflect.deleteProperty(navigator, "share");
});

describe("Приглашение оператора по ссылке", () => {
  it("создание: маска телефона, окно со ссылкой, «Копировать», подсказка про один показ и 72 ч", async () => {
    await signIn("r.saidov");
    renderOperators(`/operators?region=${TASHKENT_ID}`);
    const user = userEvent.setup();
    const form = await fillCreateForm(user, "901234567");
    expect(within(form).getByLabelText(i18n.t("operators.phone"))).toHaveValue("+998 90 123 45 67");
    await user.click(within(form).getByRole("button", { name: i18n.t("operators.create_submit") }));

    const dialog = await screen.findByRole("dialog", { name: i18n.t("operators.link_title") });
    const link = within(dialog).getByLabelText(i18n.t("operators.link_label"));
    expect(link).toHaveDisplayValue(/^https:\/\/t\.me\//);
    if (!(link instanceof HTMLInputElement)) throw new Error("Ссылка должна быть в поле ввода");
    expect(dialog).toHaveTextContent(i18n.t("operators.link_once_title"));
    expect(dialog).toHaveTextContent(/72 ч/);
    expect(within(dialog).queryByRole("button", { name: i18n.t("operators.share") })).toBeNull();

    await user.click(within(dialog).getByRole("button", { name: i18n.t("operators.copy") }));
    expect(await navigator.clipboard.readText()).toBe(link.value);
    await user.click(within(dialog).getByRole("button", { name: i18n.t("operators.link_done") }));
    expect(await screen.findByText(NEW_NAME)).toBeInTheDocument();
  });

  it("«Поделиться» есть там, где работает Web Share API, и передаёт ссылку", async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    await signIn("r.saidov");
    renderOperators(`/operators?region=${TASHKENT_ID}`);
    const user = userEvent.setup();
    const form = await fillCreateForm(user, "901234567");
    await user.click(within(form).getByRole("button", { name: i18n.t("operators.create_submit") }));
    const dialog = await screen.findByRole("dialog", { name: i18n.t("operators.link_title") });
    await user.click(within(dialog).getByRole("button", { name: i18n.t("operators.share") }));
    expect(share).toHaveBeenCalledTimes(1);
    expect(share.mock.calls[0]?.[0]?.url).toMatch(/^https:\/\/t\.me\//);
  });

  it("занятый номер: ошибка под полем телефона, окно остаётся открытым (OPERATOR_PHONE_TAKEN)", async () => {
    await signIn("r.saidov");
    renderOperators(`/operators?region=${TASHKENT_ID}`);
    const user = userEvent.setup();
    const form = await fillCreateForm(user, "901110001");
    await user.click(within(form).getByRole("button", { name: i18n.t("operators.create_submit") }));
    expect(
      await within(form).findByText(i18n.t("operators.err_phone_operator", { name: AZIZ })),
    ).toBeInTheDocument();
    expect(within(form).getByLabelText(i18n.t("operators.phone"))).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  it("номер оператора из архива: форма предлагает вернуть его и выдаёт новую ссылку", async () => {
    await signIn("r.saidov");
    renderOperators(`/operators?region=${TASHKENT_ID}`);
    const [archived] = (await currentTestAdminApi().listOperators({ status: "disabled" })).items;
    if (!archived) throw new Error("В моке нет оператора в архиве");
    const user = userEvent.setup();
    const form = await fillCreateForm(user, archived.phone.replace("+998", ""));
    await user.click(within(form).getByRole("button", { name: i18n.t("operators.create_submit") }));
    expect(
      await within(form).findByText(
        i18n.t("operators.archived_title", { name: archived.full_name }),
      ),
    ).toBeInTheDocument();

    await user.click(
      within(form).getByRole("button", { name: i18n.t("operators.action_restore") }),
    );

    expect(
      await screen.findByRole("dialog", { name: i18n.t("operators.link_title") }),
    ).toHaveTextContent(NEW_NAME);
    expect(await currentTestAdminApi().getOperator(archived.id)).toMatchObject({
      full_name: NEW_NAME,
      status: "invited",
    });
  });

  it("бот не настроен (503): понятное сообщение над формой", async () => {
    await signIn("r.saidov");
    renderOperators(`/operators?region=${TASHKENT_ID}`);
    const user = userEvent.setup();
    const form = await fillCreateForm(user, "901230503");
    await user.click(within(form).getByRole("button", { name: i18n.t("operators.create_submit") }));
    expect(
      await within(form).findByText(i18n.t("operators.err_bot_unavailable")),
    ).toBeInTheDocument();
  });

  it("неполный телефон не уходит на сервер", async () => {
    await signIn("r.saidov");
    renderOperators(`/operators?region=${TASHKENT_ID}`);
    const create = vi.spyOn(currentTestAdminApi(), "createOperator");
    const user = userEvent.setup();
    const form = await fillCreateForm(user, "9012");
    await user.click(within(form).getByRole("button", { name: i18n.t("operators.create_submit") }));
    expect(await within(form).findByText(i18n.t("operators.phone_invalid"))).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });
});

describe("Действия над доступом", () => {
  it("перевыпуск: подтверждение, затем окно с новой ссылкой", async () => {
    await signIn("r.saidov");
    renderOperators();
    const user = userEvent.setup();
    await screen.findByText(SHAHZOD);
    await user.click(await menuButton(SHAHZOD));
    await user.click(
      await screen.findByRole("menuitem", { name: i18n.t("operators.action_reissue") }),
    );
    const confirm = await screen.findByRole("alertdialog");
    expect(confirm).toHaveTextContent(i18n.t("operators.reissue_text", { name: SHAHZOD }));
    await user.click(
      within(confirm).getByRole("button", { name: i18n.t("operators.reissue_confirm") }),
    );
    const dialog = await screen.findByRole("dialog", { name: i18n.t("operators.link_title") });
    expect(within(dialog).getByLabelText(i18n.t("operators.link_label"))).toHaveDisplayValue(
      /^https:\/\/t\.me\//,
    );
  });

  it("конфликт статуса при перевыпуске: причина остаётся в окне подтверждения", async () => {
    await signIn("r.saidov");
    vi.spyOn(currentTestAdminApi(), "reissueOperatorInvitation").mockRejectedValue(
      mockError(409, "OPERATOR_STATE_CONFLICT", { ru: "x", uz: "x", en: "x" }),
    );
    renderOperators();
    const user = userEvent.setup();
    await screen.findByText(NODIRA);
    await user.click(await menuButton(NODIRA));
    await user.click(
      await screen.findByRole("menuitem", { name: i18n.t("operators.action_reissue") }),
    );
    const confirm = await screen.findByRole("alertdialog");
    await user.click(
      within(confirm).getByRole("button", { name: i18n.t("operators.reissue_confirm") }),
    );
    expect(
      await within(confirm).findByText(i18n.t("operators.err_state_conflict")),
    ).toBeInTheDocument();
  });

  it("в архив: окно объясняет последствия, после подтверждения оператор уходит из «Активных»", async () => {
    await signIn("r.saidov");
    renderOperators();
    const user = userEvent.setup();
    await screen.findByText(AZIZ);
    await user.click(await menuButton(AZIZ));
    await user.click(
      await screen.findByRole("menuitem", { name: i18n.t("operators.action_unlink") }),
    );
    const confirm = await screen.findByRole("alertdialog");
    expect(confirm).toHaveTextContent(/не закончил, освободятся/);
    expect(confirm).toHaveTextContent(/история сохранятся/);
    await user.click(
      within(confirm).getByRole("button", { name: i18n.t("operators.unlink_confirm") }),
    );
    await waitFor(() => expect(screen.queryByText(AZIZ)).toBeNull());
    await user.click(screen.getByRole("radio", { name: i18n.t("operators.tab_archive") }));
    expect((await screen.findByText(AZIZ)).closest("tr")).toHaveTextContent(
      i18n.t("operator_access.unlinked"),
    );
  });

  it("возврат из архива: новая ссылка в окне", async () => {
    await signIn("r.saidov");
    renderOperators();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("radio", { name: i18n.t("operators.tab_archive") }));
    await user.click(await menuButton("Жасур Эргашев"));
    await user.click(
      await screen.findByRole("menuitem", { name: i18n.t("operators.action_restore") }),
    );
    const confirm = await screen.findByRole("alertdialog");
    await user.click(
      within(confirm).getByRole("button", { name: i18n.t("operators.restore_confirm") }),
    );
    expect(
      await screen.findByRole("dialog", { name: i18n.t("operators.link_title") }),
    ).toBeVisible();
  });

  it("отзыв ссылки: подтверждение и тег «Нет ссылки» после обновления", async () => {
    await signIn("r.saidov");
    renderOperators();
    const user = userEvent.setup();
    await screen.findByText(SHAHZOD);
    await user.click(await menuButton(SHAHZOD));
    await user.click(
      await screen.findByRole("menuitem", { name: i18n.t("operators.action_revoke_link") }),
    );
    const confirm = await screen.findByRole("alertdialog");
    await user.click(
      within(confirm).getByRole("button", { name: i18n.t("operators.revoke_link_confirm") }),
    );
    await waitFor(() =>
      expect(screen.getByText(SHAHZOD).closest("tr")).toHaveTextContent(
        i18n.t("operator_access.no_invitation"),
      ),
    );
  });

  it("«Профиль оператора» в меню строки открывает страницу профиля", async () => {
    await signIn("r.saidov");
    const { router } = renderOperators();
    const user = userEvent.setup();
    await screen.findByText(AZIZ);
    await user.click(await menuButton(AZIZ));
    await user.click(
      await screen.findByRole("menuitem", { name: i18n.t("operators.action_open") }),
    );
    await waitFor(() => expect(router.state.location.pathname).toBe(`/operators/${AZIZ_ID}`));
    expect(await screen.findByRole("heading", { level: 1, name: AZIZ })).toBeInTheDocument();
  });
});
