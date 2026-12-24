import { expect, test } from "@playwright/test";
import { ROUTES } from "../src/shared/config/routes";
import { ACCOUNTS, signIn } from "./support/session";

test("параметры: разделы раскрываются по одному, «Сохранить» появляется после изменения", async ({
  page,
}) => {
  const t = await signIn(page, ACCOUNTS.superadmin);
  await page.goto(ROUTES.settingsParameters);
  const deviation = page.getByRole("textbox", {
    name: t("params.name_price_deviation_threshold_percent"),
    exact: true,
  });
  await expect(deviation).toHaveValue("30");
  const save = page.getByRole("button", { name: t("settings_common.save") });
  await expect(save).toHaveCount(0);
  await deviation.fill("40");
  await save.click();
  await expect(save).toHaveCount(0);

  await page.getByRole("button", { name: t("params.section_days") }).click();
  await expect(deviation).toHaveCount(0);
  await expect(
    page.getByRole("textbox", { name: t("params.name_collection_days_week"), exact: true }),
  ).toHaveValue("3");
});

test("новый тип промо: количество и код открываются по ссылкам", async ({ page }) => {
  const t = await signIn(page, ACCOUNTS.superadmin);
  await page.goto(`${ROUTES.settingsParameters}?tab=promo`);
  await page.getByRole("button", { name: t("promo_types.add") }).click();
  const dialog = page.getByRole("dialog", { name: t("promo_types.create_title") });
  await expect(dialog.getByLabel(t("promo_types.f_code"))).toHaveCount(0);
  await dialog.getByRole("button", { name: t("promo_types.bundle_link") }).click();
  await dialog.getByLabel(t("promo_types.f_paid_qty")).fill("3");
  await dialog.getByRole("button", { name: t("actions.save") }).click();
  await expect(dialog.getByText(t("promo_types.err_bundle_together"))).toBeVisible();
  await dialog.getByRole("button", { name: t("promo_types.more") }).click();
  await expect(dialog.getByLabel(t("promo_types.f_code"))).toBeVisible();
});
