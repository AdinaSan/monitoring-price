import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MOCK_ACCOUNTS, MOCK_MAX_ATTEMPTS } from "@/shared/api/mock";
import { i18n } from "@/shared/i18n";
import { renderWithProviders } from "@/test/render";
import { LoginForm } from "./LoginForm";

const GOOD = MOCK_ACCOUNTS.find((account) => account.login === "d.yusupova");
const DENIED = MOCK_ACCOUNTS.find((account) => account.login === "disabled.user");
const WRONG_PASSWORD = "definitely-wrong";

function setup() {
  const onSuccess = vi.fn();
  const onDenied = vi.fn();
  const user = userEvent.setup();
  renderWithProviders(<LoginForm onSuccess={onSuccess} onDenied={onDenied} />);
  const fill = async (login: string, password: string) => {
    await user.clear(screen.getByLabelText(i18n.t("common.login")));
    await user.type(screen.getByLabelText(i18n.t("common.login")), login);
    await user.clear(screen.getByLabelText(i18n.t("login.password")));
    await user.type(screen.getByLabelText(i18n.t("login.password")), password);
    await user.click(screen.getByRole("button", { name: i18n.t("login.submit") }));
  };
  return { onSuccess, onDenied, user, fill };
}

describe("LoginForm", () => {
  it("валидирует пустые и короткие значения до запроса", async () => {
    const { user, onSuccess } = setup();
    await user.click(screen.getByRole("button", { name: i18n.t("login.submit") }));
    expect(await screen.findByText(i18n.t("login.login_required"))).toBeInTheDocument();
    expect(screen.getByText(i18n.t("login.password_required"))).toBeInTheDocument();

    await user.type(screen.getByLabelText(i18n.t("common.login")), "ab");
    await user.click(screen.getByRole("button", { name: i18n.t("login.submit") }));
    expect(await screen.findByText(i18n.t("login.login_min", { count: 3 }))).toBeInTheDocument();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("успех: отдаёт профиль наверх", async () => {
    const { fill, onSuccess } = setup();
    await fill(GOOD?.login ?? "", GOOD?.password ?? "");
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    expect(onSuccess.mock.calls[0]?.[0]).toMatchObject({ login: "d.yusupova", role: "manager" });
  });

  it("неверный пароль: сообщение и уменьшающееся число попыток", async () => {
    const { fill } = setup();
    await fill("d.yusupova", WRONG_PASSWORD);
    expect(await screen.findByText(i18n.t("login.invalid_credentials"))).toBeInTheDocument();
    expect(
      screen.getByText(i18n.t("login.attempts_left", { count: MOCK_MAX_ATTEMPTS - 1 })),
    ).toBeInTheDocument();

    await fill("d.yusupova", WRONG_PASSWORD);
    expect(
      await screen.findByText(i18n.t("login.attempts_left", { count: MOCK_MAX_ATTEMPTS - 2 })),
    ).toBeInTheDocument();
  });

  it("блокировка после пяти попыток: отсчёт и отключённая кнопка", async () => {
    const { fill } = setup();
    for (let attempt = 1; attempt < MOCK_MAX_ATTEMPTS; attempt += 1) {
      await fill("d.yusupova", WRONG_PASSWORD);
      await screen.findByText(
        i18n.t("login.attempts_left", { count: MOCK_MAX_ATTEMPTS - attempt }),
      );
    }
    await fill("d.yusupova", WRONG_PASSWORD);
    expect(await screen.findByText(i18n.t("login.locked_title"))).toBeInTheDocument();
    // 15 минут минус доли секунды: 15:00 или 14:59
    const lockedButton = i18n.t("login.locked_button", { time: "" });
    expect(
      screen.getByRole("button", { name: new RegExp(`^${lockedButton}(15:00|14:59)$`) }),
    ).toBeDisabled();
  });

  it("нет доступа: сообщает причину и контакт наверх", async () => {
    const { fill, onDenied } = setup();
    await fill(DENIED?.login ?? "", DENIED?.password ?? "");
    await waitFor(() => expect(onDenied).toHaveBeenCalledTimes(1));
    expect(onDenied.mock.calls[0]).toMatchObject([
      { reason: "disabled", contact: { email: "a.karimov@korzinka.uz" } },
      "disabled.user",
    ]);
  });
});
