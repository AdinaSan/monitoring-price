import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { i18n } from "@/shared/i18n";
import { renderWithProviders } from "@/test/render";
import { signIn } from "@/test/sign-in";
import { StaffList } from "./StaffList";

const SUPER_NAME = "Рустам Саидов";

async function openRowMenu(name: string) {
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole("button", { name: `${i18n.t("staff.actions")}: ${name}` }),
  );
  return user;
}

describe("StaffList", () => {
  it("показывает сотрудников таблицей с ролью, регионами и статусом", async () => {
    await signIn("r.saidov");
    renderWithProviders(<StaffList onOperatorCreated={vi.fn()} />);
    const row = (await screen.findByText(SUPER_NAME)).closest("tr");
    expect(row).not.toBeNull();
    expect(row).toHaveTextContent(i18n.t("roles.super"));
    expect(row).toHaveTextContent(i18n.t("region.all"));
    expect(row).toHaveTextContent(i18n.t("staff_status.active"));
  });

  it("поиск без совпадений — пустое состояние со сбросом фильтров", async () => {
    await signIn("r.saidov");
    renderWithProviders(<StaffList onOperatorCreated={vi.fn()} />);
    const user = userEvent.setup();
    await user.type(
      await screen.findByLabelText(i18n.t("staff.search_label")),
      "нет-такого-сотрудника",
    );
    expect(await screen.findByText(i18n.t("staff.empty_filtered_title"))).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: i18n.t("staff.reset_filters") }));
    expect(await screen.findByText(SUPER_NAME)).toBeInTheDocument();
  });

  it("403 у менеджера: «Нет прав доступа» вместо таблицы", async () => {
    await signIn("d.yusupova");
    renderWithProviders(<StaffList onOperatorCreated={vi.fn()} />);
    expect(await screen.findByText(i18n.t("no_access.title"))).toBeInTheDocument();
  });

  it("отключение последнего суперадмина: окно остаётся, причина — LAST_SUPERADMIN", async () => {
    await signIn("r.saidov");
    renderWithProviders(<StaffList onOperatorCreated={vi.fn()} />);
    await screen.findByText(SUPER_NAME);
    const user = await openRowMenu(SUPER_NAME);
    await user.click(await screen.findByRole("menuitem", { name: i18n.t("staff.action_disable") }));

    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText(i18n.t("staff.disable_title"))).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: i18n.t("staff.disable_confirm") }));
    expect(await within(dialog).findByText(/последнего суперадмина/)).toBeInTheDocument();
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });

  it("отключение обычного сотрудника меняет его статус в списке", async () => {
    await signIn("r.saidov");
    renderWithProviders(<StaffList onOperatorCreated={vi.fn()} />);
    const name = "Малика Турсунова";
    await screen.findByText(name);
    const user = await openRowMenu(name);
    await user.click(await screen.findByRole("menuitem", { name: i18n.t("staff.action_disable") }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: i18n.t("staff.disable_confirm") }));
    const row = (await screen.findByText(name)).closest("tr");
    await screen.findByText(i18n.t("staff.disabled_done", { name }));
    expect(row).toHaveTextContent(i18n.t("staff_status.disabled"));
  });
});
