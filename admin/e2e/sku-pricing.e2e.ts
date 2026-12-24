import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import type { TFunction } from "i18next";
import { ourStoresTabPath, ROUTES } from "../src/shared/config/routes";
import { ACCOUNTS, signIn } from "./support/session";

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
/** Панель инструментов dev-сервера Vite — не часть приложения. */
const DEV_OVERLAY = "devframes-dock-embedded";

async function chooseFile(page: Page, name: string) {
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name, mimeType: XLSX, buffer: Buffer.from("x") });
}

async function openPricingUpload(page: Page): Promise<TFunction> {
  const t = await signIn(page, ACCOUNTS.superadmin);
  await page.goto(ourStoresTabPath);
  await page.getByRole("link", { name: t("sku_pricing.upload") }).click();
  await expect(page).toHaveURL(new RegExp(ROUTES.settingsSkuPricingImport));
  return t;
}

test("наборы: метки в списке, фильтр по набору и выбор наборов в карточке SKU", async ({
  page,
}) => {
  const t = await signIn(page, ACCOUNTS.superadmin);
  await page.goto(ROUTES.settingsSkus);
  const summary = page.getByRole("list", { name: t("sku_sets.summary") });
  await summary.getByRole("button", { name: new RegExp(`^${t("sku_sets.name_skvi")}`) }).click();
  const tags = page.getByRole("list", { name: t("sku_sets.label"), exact: true });
  await expect(tags).toHaveCount(6);
  for (const tag of await tags.all()) await expect(tag).toHaveText(t("sku_sets.name_skvi"));

  await page
    .getByRole("button", { name: new RegExp(`^${t("settings_common.actions")}:`) })
    .first()
    .click();
  await page.getByText(t("settings_common.edit"), { exact: true }).click();
  const dialog = page.getByRole("dialog", { name: t("catalog.edit_title") });
  await expect(dialog.getByText(t("sku_pricing.sales_title"))).toBeVisible();
  await expect(dialog.getByText(t("sku_pricing.purchase_price"))).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).exclude(DEV_OVERLAY).analyze();
  expect(violations.map((item) => `${item.id}: ${item.help}`)).toEqual([]);
});

test("«Цены и продажи»: загрузка из «Наших магазинов» → отчёт → применение", async ({ page }) => {
  const t = await openPricingUpload(page);
  const guide = page.getByTestId("import-file-guide");
  const download = page.waitForEvent("download");
  await guide.getByRole("button", { name: t("xlsx_import.template") }).click();
  expect((await download).suggestedFilename()).toBe("prices-and-sales-template.xlsx");

  await chooseFile(page, "prices.xlsx");
  await expect(page.getByRole("heading", { name: t("sku_pricing.sheets_title") })).toBeVisible();
  await page.getByRole("button", { name: t("xlsx_import.apply"), exact: true }).click();
  await expect(page.getByText(t("xlsx_import.applied_title"))).toBeVisible();
  await page
    .getByRole("link", { name: t("sku_pricing.back") })
    .last()
    .click();
  await expect(page.getByRole("heading", { name: t("sku_pricing.title") })).toBeVisible();
});

test("файл с неизвестными кодами: коды списком, применить нельзя", async ({ page }) => {
  const t = await openPricingUpload(page);
  await chooseFile(page, "prices-error.xlsx");
  const info = page.getByRole("region", { name: t("sku_pricing.sheets_title") });
  await expect(info.getByText(t("sku_pricing.unknown_stores"))).toBeVisible();
  await expect(info.getByText("K999", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: t("xlsx_import.apply"), exact: true }),
  ).toBeDisabled();
});

test("карточка магазина: общие цены отдельно от цен из файла корзины", async ({ page }) => {
  const t = await signIn(page, ACCOUNTS.superadmin);
  await page.goto(ourStoresTabPath);
  await page.getByRole("button", { name: /^K097/ }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByText(t("sku_pricing.shared_hint"))).toBeVisible();
  await sheet.getByRole("radio", { name: t("sku_pricing.basket_title") }).click();
  await expect(sheet.getByText(t("locations.prices_title"))).toBeVisible();
  await sheet.getByRole("radio", { name: t("sku_pricing.shared_title") }).click();
  await sheet
    .getByRole("button", { name: new RegExp(`^${t("sku_pricing.edit_price")}:`) })
    .first()
    .click();
  const dialog = page.getByRole("dialog", { name: t("sku_pricing.edit_price") });
  await dialog.getByLabel(t("locations.f_price")).fill("15 500");
  await dialog.getByLabel(t("sku_pricing.f_regular")).fill("");
  await dialog.getByRole("button", { name: t("actions.save") }).click();
  await expect(page.getByText(t("sku_pricing.price_saved"))).toBeVisible();
});
