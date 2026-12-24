import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { WidgetType } from "@/shared/api";
import { i18n } from "@/shared/i18n";
import { currentTestAdminApi } from "@/test/api-double";
import { renderPage } from "@/test/monitoring";
import { signIn } from "@/test/sign-in";
import { DashboardWidgets } from "./DashboardWidgets";

const render = () => renderPage(<DashboardWidgets />, "/");
const title = (type: WidgetType) => i18n.t(`widgets.${type}.title`);

type User = ReturnType<typeof userEvent.setup>;
async function openMenu(user: User, type: WidgetType) {
  const card = await screen.findByRole("region", { name: title(type) });
  await user.click(
    within(card).getByRole("button", { name: i18n.t("widgets.toolbar", { title: title(type) }) }),
  );
}

describe("«Мои виджеты» на дашборде (AD-7.01)", () => {
  it("показывает раскладку роли по умолчанию с данными виджетов", async () => {
    await signIn("r.saidov");
    render();
    expect(await screen.findByRole("region", { name: title("wave_coverage") })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: title("region_comparison") })).toBeInTheDocument();
    expect(screen.getByText(i18n.t("widgets.section_default"))).toBeInTheDocument();
    expect(await screen.findAllByText(i18n.t("widgets.view.collected"))).not.toHaveLength(0);
  });

  it("«⋯ → Ниже» прямо на карточке сохраняет новый порядок всей раскладкой", async () => {
    await signIn("r.saidov");
    const save = vi.spyOn(currentTestAdminApi(), "saveDashboardLayout");
    render();
    const user = userEvent.setup();
    await openMenu(user, "wave_coverage");
    await user.click(await screen.findByRole("menuitem", { name: i18n.t("widgets.move_down") }));
    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    const [body] = save.mock.calls[0] ?? [];
    expect(body?.widgets.slice(0, 2).map((item) => item.type)).toEqual([
      "region_comparison",
      "wave_coverage",
    ]);
  });

  it("«Шире» меняет размер до предела; у края кнопка выключена и объясняет почему", async () => {
    await signIn("r.saidov");
    render();
    const user = userEvent.setup();
    const card = await screen.findByRole("region", { name: title("wave_coverage") });
    const step = (key: "narrower" | "wider") =>
      within(card).getByRole("button", {
        name: `${i18n.t(`widgets.${key}`)}: ${title("wave_coverage")}`,
      });
    expect(card).toHaveAttribute("data-size", "narrow");
    expect(step("narrower")).toBeDisabled();
    expect(step("narrower")).toHaveAttribute("title", i18n.t("widgets.narrower_end"));
    await user.click(step("wider"));
    expect(card).toHaveAttribute("data-size", "half");
    await user.click(step("wider"));
    expect(card).toHaveAttribute("data-size", "full");
    expect(step("wider")).toBeDisabled();
    expect(step("wider")).toHaveAttribute("title", i18n.t("widgets.wider_end"));
    expect(step("narrower")).toHaveFocus();
  });

  it("«Убрать» убирает виджет, «Сбросить» возвращает раскладку роли", async () => {
    await signIn("r.saidov");
    render();
    const user = userEvent.setup();
    await openMenu(user, "wave_coverage");
    await user.click(await screen.findByRole("menuitem", { name: i18n.t("widgets.remove") }));
    await waitFor(() =>
      expect(screen.queryByRole("region", { name: title("wave_coverage") })).toBeNull(),
    );
    await user.click(await screen.findByRole("button", { name: i18n.t("widgets.section_menu") }));
    await user.click(await screen.findByRole("menuitem", { name: i18n.t("widgets.reset_menu") }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: i18n.t("widgets.reset") }));
    expect(await screen.findByRole("region", { name: title("wave_coverage") })).toBeInTheDocument();
  });

  it("закреплённый сбор — пометка на карточке", async () => {
    await signIn("r.saidov");
    const api = currentTestAdminApi();
    const layout = await api.getDashboardLayout();
    const wave = (await api.listWaves({ page: 1, page_size: 1 })).items[0];
    await api.saveDashboardLayout({
      widgets: layout.widgets.map((item) =>
        item.type === "wave_coverage" ? { ...item, filters: { wave_id: wave?.id } } : item,
      ),
    });
    render();
    const card = await screen.findByRole("region", { name: title("wave_coverage") });
    expect(await within(card).findByText(/^закреплён сбор .*\d/)).toBeInTheDocument();
  });
});
