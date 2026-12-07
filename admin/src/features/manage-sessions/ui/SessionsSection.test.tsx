import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { i18n } from "@/shared/i18n";
import { currentTestAdminApi } from "@/test/api-double";
import { renderWithProviders } from "@/test/render";
import { signIn } from "@/test/sign-in";
import { SessionsSection } from "./SessionsSection";

const end = () => i18n.t("sessions.end");
const endOthers = () => i18n.t("sessions.end_others");

describe("SessionsSection", () => {
  it("показывает скелет, затем сеансы: текущий с тегом, остальные с «Завершить»", async () => {
    await signIn("r.saidov");
    renderWithProviders(<SessionsSection />);
    expect(screen.getByRole("status", { name: i18n.t("common.loading") })).toBeInTheDocument();
    expect(await screen.findByText(i18n.t("sessions.current"))).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: new RegExp(`^${end()}:`) })).toHaveLength(2);
    expect(screen.getByText(/Chrome · macOS/)).toBeInTheDocument();
  });

  it("«Завершить» убирает сеанс из списка", async () => {
    await signIn("r.saidov");
    renderWithProviders(<SessionsSection />);
    const user = userEvent.setup();
    const buttons = await screen.findAllByRole("button", { name: new RegExp(`^${end()}:`) });
    await user.click(buttons[0] ?? document.body);
    await waitFor(() =>
      expect(screen.getAllByRole("button", { name: new RegExp(`^${end()}:`) })).toHaveLength(1),
    );
  });

  it("«Завершить все остальные» просит подтверждение и оставляет только текущий сеанс", async () => {
    await signIn("r.saidov");
    renderWithProviders(<SessionsSection />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: endOthers() }));

    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText(i18n.t("sessions.end_others_title"))).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: endOthers() }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: endOthers() })).not.toBeInTheDocument(),
    );
    expect(screen.getByText(i18n.t("sessions.current"))).toBeInTheDocument();
    expect(screen.queryByText(/Safari · iOS/)).not.toBeInTheDocument();
  });

  it("отмена подтверждения ничего не завершает", async () => {
    await signIn("r.saidov");
    renderWithProviders(<SessionsSection />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: endOthers() }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: i18n.t("actions.cancel") }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(screen.getAllByRole("button", { name: new RegExp(`^${end()}:`) })).toHaveLength(2);
  });

  it("ошибка загрузки: сообщение и «Повторить»", async () => {
    await signIn("r.saidov");
    const api = currentTestAdminApi();
    const spy = vi.spyOn(api, "listSessions").mockRejectedValueOnce(new Error("boom"));
    renderWithProviders(<SessionsSection />);
    const user = userEvent.setup();
    expect(await screen.findByText(i18n.t("states.load_error_title"))).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: i18n.t("session.retry") }));
    expect(await screen.findByText(i18n.t("sessions.current"))).toBeInTheDocument();
    expect(spy).toHaveBeenCalledTimes(2);
  });
});
