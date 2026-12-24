import { expect, test } from "@playwright/test";
import { ROUTES } from "../src/shared/config/routes";
import { ACCOUNTS, signIn } from "./support/session";

test("метрики: объяснение словами, формула и правка — по нажатию", async ({ page }) => {
  const t = await signIn(page, ACCOUNTS.superadmin);
  await page.goto(ROUTES.settingsMetrics);
  await expect(page.getByText(t("metrics.meaning_pi"))).toBeVisible();
  await expect(page.getByText(/SUM\(/)).toHaveCount(0);
  await page.getByRole("button", { name: /^Прайс-индекс/ }).click();
  await expect(page.getByText(/^SUM\(/)).toBeVisible();
  await page.getByRole("button", { name: t("settings_common.edit"), exact: true }).click();
  await expect(page.getByRole("dialog", { name: t("metrics.edit_title") })).toBeVisible();
});
