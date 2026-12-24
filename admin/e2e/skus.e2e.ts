import { expect, test } from "@playwright/test";
import { ROUTES } from "../src/shared/config/routes";
import { pick } from "./support/pick";
import { ACCOUNTS, signIn } from "./support/session";

test("справочник SKU: фильтры по кнопке, метка снимает фильтр, название открывает товар", async ({
  page,
  isMobile,
}) => {
  const t = await signIn(page, ACCOUNTS.superadmin);
  await page.goto(ROUTES.settingsSkus);
  await page.getByRole("button", { name: t("filters.open"), exact: true }).click();
  await page.getByRole("checkbox", { name: t("catalog.only_no_ean") }).click();
  await pick(page, t("catalog.filter_source"), t("catalog.source_manual"));
  if (isMobile) await page.getByRole("button", { name: t("filters.done"), exact: true }).click();

  await expect(page.getByRole("button", { name: t("filters.open_count", { n: 2 }) })).toBeVisible();
  const item = page.getByRole("button", { name: "Картофель мытый", exact: true });
  await expect(item).toBeVisible();
  await page
    .getByRole("button", { name: t("filters.remove", { name: t("catalog.source_manual") }) })
    .click();
  await expect(page.getByRole("button", { name: t("filters.open_count", { n: 1 }) })).toBeVisible();

  await item.click();
  await expect(page.getByRole("dialog", { name: t("catalog.edit_title") })).toBeVisible();
});
