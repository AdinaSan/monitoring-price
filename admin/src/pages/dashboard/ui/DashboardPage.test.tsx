import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { i18n } from "@/shared/i18n";
import { currentTestAdminApi } from "@/test/api-double";
import { renderPage } from "@/test/monitoring";
import { signIn } from "@/test/sign-in";
import { DashboardPage } from "./DashboardPage";

const render = () => renderPage(<DashboardPage />, "/");

const analytics = () =>
  screen.findByRole("button", { name: i18n.t("dashboard_screen.analytics_title") });

beforeEach(() => localStorage.clear());

describe("Дашборд (AD-5.06)", () => {
  it("сверху — плитки, сборы, «Требуют внимания» и «Сейчас в маркетах»; графики свёрнуты", async () => {
    await signIn("r.saidov");
    const summary = vi.spyOn(currentTestAdminApi(), "getDashboard");
    render();
    for (const key of ["tile_review", "attention_title", "tile_collecting"] as const) {
      expect(
        await screen.findByRole("region", { name: i18n.t(`dashboard_screen.${key}`) }),
      ).toBeInTheDocument();
    }
    expect(screen.getByText(i18n.t("dashboard_screen.running_title"))).toBeInTheDocument();
    expect(await screen.findAllByText(i18n.t("dashboard_screen.kind_overdue"))).not.toHaveLength(0);
    expect(
      await screen.findAllByRole("button", { name: i18n.t("dashboard_screen.unlock") }),
    ).toHaveLength(2);
    expect(await analytics()).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText(i18n.t("dashboard_screen.matrix_title"))).toBeNull();
    expect(summary).not.toHaveBeenCalled();
  });

  it("«Графики и виджеты» раскрываются и остаются открытыми у этого сотрудника", async () => {
    await signIn("r.saidov");
    const { unmount } = render();
    const user = userEvent.setup();
    await user.click(await analytics());
    expect(await screen.findAllByText(i18n.t("dashboard_screen.coverage_title"))).not.toHaveLength(
      0,
    );
    expect(await screen.findByText(i18n.t("dashboard_screen.matrix_title"))).toBeInTheDocument();
    expect(await screen.findByText(i18n.t("widgets.section_title"))).toBeInTheDocument();
    expect(screen.getByRole("link", { name: i18n.t("common.add_widget") })).toBeInTheDocument();
    unmount();

    render();
    expect(await analytics()).toHaveAttribute("aria-expanded", "true");
    cleanup();

    await signIn("m.tursunova");
    render();
    expect(await analytics()).toHaveAttribute("aria-expanded", "false");
  });

  it("переключает «Дни» на «Статус»: строки по статусам", async () => {
    await signIn("r.saidov");
    render();
    const user = userEvent.setup();
    await user.click(await analytics());
    await user.click(
      await screen.findByRole("radio", { name: i18n.t("dashboard_screen.by_status") }),
    );
    expect(await screen.findByLabelText(i18n.t("dashboard_screen.by_status"))).toBeInTheDocument();
    expect(screen.getByText(i18n.t("row_status.office_checked"))).toBeInTheDocument();
  });

  it("«Снять блокировку»: подтверждение, запрос и исчезновение оператора из списка", async () => {
    await signIn("r.saidov");
    const unlock = vi.spyOn(currentTestAdminApi(), "unlockTask");
    render();
    const user = userEvent.setup();
    const buttons = await screen.findAllByRole("button", {
      name: i18n.t("dashboard_screen.unlock"),
    });
    await user.click(buttons[0] ?? document.body);
    const dialog = await screen.findByRole("alertdialog");
    await user.click(
      within(dialog).getByRole("button", { name: i18n.t("dashboard_screen.unlock") }),
    );
    await waitFor(() => expect(unlock).toHaveBeenCalledOnce());
    await waitFor(() =>
      expect(
        screen.getAllByRole("button", { name: i18n.t("dashboard_screen.unlock") }),
      ).toHaveLength(1),
    );
  });

  it("у утверждающего нет кнопки снятия блокировки (нет operators.manage)", async () => {
    await signIn("l.nuriddinova");
    render();
    await screen.findByText(i18n.t("dashboard_screen.live_title"));
    await screen.findAllByText(/Феруза|Камола/);
    expect(screen.queryByRole("button", { name: i18n.t("dashboard_screen.unlock") })).toBeNull();
  });

  it("сборов нет — «Сейчас сборов нет»", async () => {
    await signIn("b.nazarov");
    render();
    expect(await screen.findByText(i18n.t("dashboard_screen.empty_title"))).toBeInTheDocument();
  });

  it("ошибка загрузки — блок с «Повторить»", async () => {
    await signIn("r.saidov");
    vi.spyOn(currentTestAdminApi(), "getDashboardNow").mockRejectedValue(new Error("boom"));
    render();
    expect(
      await screen.findByRole("button", { name: i18n.t("session.retry") }),
    ).toBeInTheDocument();
  });
});
