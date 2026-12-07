import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { currentTestAdminApi } from "@/test/api-double";
import { renderSettingsScreen, SUPER_LOGIN } from "@/test/settings";
import { signIn } from "@/test/sign-in";
import { tr as t } from "@/test/translate";
import { EmailNotifications } from "./EmailNotifications";

const READ_ONLY_MANAGER = "d.yusupova";
const name = (event: "rows_pending_review" | "wave_collected" | "operator_login_denied") =>
  t(`profile_email.events.${event}.name`);

describe("Профиль: письма на почту", () => {
  it("показывает только письма, доступные роли", async () => {
    await renderSettingsScreen(<EmailNotifications />, READ_ONLY_MANAGER);
    expect(
      await screen.findByRole("checkbox", { name: new RegExp(name("wave_collected")) }),
    ).toBeChecked();
    expect(
      screen.queryByRole("checkbox", { name: new RegExp(name("operator_login_denied")) }),
    ).toBeNull();
  });

  it("переключатель отправляет PUT с одной подпиской и остаётся выключенным", async () => {
    const update = vi.spyOn(currentTestAdminApi(), "updateEmailSubscriptions");
    await renderSettingsScreen(<EmailNotifications />, SUPER_LOGIN);
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("checkbox", { name: new RegExp(name("wave_collected")) }),
    );
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith([{ event: "wave_collected", is_enabled: false }]),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("checkbox", { name: new RegExp(name("wave_collected")) }),
      ).not.toBeChecked(),
    );
  });

  it("при ошибке сервера переключатель сначала меняется, затем откатывается", async () => {
    let fail: (reason: Error) => void = () => undefined;
    vi.spyOn(currentTestAdminApi(), "updateEmailSubscriptions").mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          fail = reject;
        }),
    );
    await renderSettingsScreen(<EmailNotifications />, SUPER_LOGIN);
    const user = userEvent.setup();
    const box = await screen.findByRole("checkbox", {
      name: new RegExp(name("rows_pending_review")),
    });
    await user.click(box);
    await waitFor(() => expect(box).not.toBeChecked());
    fail(new Error("fail"));
    await waitFor(() => expect(box).toBeChecked());
  });

  it("без почты в профиле — подсказка, что письма уходят на почту профиля", async () => {
    await signIn(SUPER_LOGIN);
    const api = currentTestAdminApi();
    const me = await api.me();
    vi.spyOn(api, "me").mockResolvedValue({ ...me, email: "" });
    await renderSettingsScreen(<EmailNotifications />, SUPER_LOGIN);
    expect(await screen.findByText(t("profile_email.no_email"))).toBeInTheDocument();
  });

  it("с почтой — строка, куда придут письма", async () => {
    await renderSettingsScreen(<EmailNotifications />, SUPER_LOGIN);
    expect(
      await screen.findByText(t("profile_email.sent_to", { email: "r.saidov@korzinka.uz" })),
    ).toBeInTheDocument();
  });
});
