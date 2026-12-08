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

describe("«Мои виджеты» на дашборде (AD-7.01)", () => {
  it("показывает раскладку роли по умолчанию с данными виджетов", async () => {
    await signIn("r.saidov");
    render();
    expect(await screen.findByRole("region", { name: title("wave_coverage") })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: title("region_comparison") })).toBeInTheDocument();
    expect(screen.getByText(i18n.t("widgets.section_default"))).toBeInTheDocument();
    expect(await screen.findAllByText(i18n.t("widgets.view.collected"))).not.toHaveLength(0);
  });

  it("«Настроить»: сдвиг ниже сохраняет новый порядок всей раскладкой", async () => {
    await signIn("r.saidov");
    const save = vi.spyOn(currentTestAdminApi(), "saveDashboardLayout");
    render();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: i18n.t("widgets.customize") }));
    const coverage = screen.getByRole("region", { name: title("wave_coverage") });
    await user.click(
      within(coverage).getByRole("button", {
        name: `${i18n.t("widgets.move_down")}: ${title("wave_coverage")}`,
      }),
    );
    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    const [body] = save.mock.calls[0] ?? [];
    expect(body?.widgets.slice(0, 2).map((item) => item.type)).toEqual([
      "region_comparison",
      "wave_coverage",
    ]);
  });

  it("«Убрать» убирает виджет, «Сбросить» возвращает раскладку роли", async () => {
    await signIn("r.saidov");
    render();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: i18n.t("widgets.customize") }));
    await user.click(
      screen.getByRole("button", {
        name: `${i18n.t("widgets.remove")}: ${title("wave_coverage")}`,
      }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("region", { name: title("wave_coverage") })).toBeNull(),
    );
    await user.click(await screen.findByRole("button", { name: i18n.t("widgets.reset") }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: i18n.t("widgets.reset") }));
    expect(await screen.findByRole("region", { name: title("wave_coverage") })).toBeInTheDocument();
  });
});
