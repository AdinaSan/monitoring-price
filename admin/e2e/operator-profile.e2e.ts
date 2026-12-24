import { expect, test } from "@playwright/test";
import { ACCOUNTS, signIn } from "./support/session";

const AZIZ = "Азиз Каримов";

test.describe("Профиль оператора (AD-5.09)", () => {
  test("из списка в профиль: доступ, маркеты, статистика, календарь", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await page.goto("/operators");
    await page
      .getByRole("link", { name: new RegExp(AZIZ) })
      .first()
      .click();
    await expect(page.getByRole("heading", { level: 1, name: AZIZ })).toBeVisible();
    await expect(page.getByText(t("operator_events.activated"))).toBeVisible();
    await expect(page.getByText(t("operator_profile.markets_title"))).toBeVisible();
    await expect(page.getByText(t("operator_profile.kpi_visits"))).toBeVisible();

    await page.getByRole("radio", { name: t("operator_profile.period_quarter") }).click();
    await expect(
      page.getByRole("heading", { name: t("operator_profile.chart_checked") }),
    ).toBeVisible();
    await page.getByRole("button", { name: t("operator_profile.calendar_prev") }).click();
    await expect(page.getByText(t("operator_profile.calendar_legend"))).toBeVisible();

    await page.getByRole("link", { name: t("operator_profile.back") }).click();
    await expect(page).toHaveURL(/\/settings\/roles\?tab=operators/);
  });
});
