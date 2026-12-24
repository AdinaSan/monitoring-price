import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { currentTestAdminApi } from "@/test/api-double";
import { renderSettingsScreen, SUPER_LOGIN } from "@/test/settings";
import { signIn } from "@/test/sign-in";
import { tr as t } from "@/test/translate";
import { useMobileViewport } from "@/test/viewport";
import { MetricsPanel } from "./MetricsPanel";

describe("Метрики и формулы: телефон", () => {
  it("редактор открывается шторкой: формула, подсказки и кнопки сохранения доступны", async () => {
    useMobileViewport();
    await signIn(SUPER_LOGIN);
    await currentTestAdminApi().createMetric({
      code: "mobile_metric",
      name: { ru: "Мобильная", uz: "Mobil", en: "Mobile" },
      formula: "COUNT(found)",
      format: "number",
      decimals: 0,
      level: "competitor",
    });
    await renderSettingsScreen(<MetricsPanel />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /^Мобильная/ }));
    await user.click(await screen.findByRole("button", { name: t("settings_common.edit") }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByLabelText(t("metrics.f_formula"))).toHaveValue("COUNT(found)");
    expect(within(sheet).getByRole("tab", { name: t("metrics.hints_fields") })).toBeInTheDocument();
    expect(within(sheet).getByRole("button", { name: t("actions.save") })).toBeInTheDocument();
  });
});
