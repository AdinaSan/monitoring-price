import { expect, test, type Page } from "@playwright/test";
import {
  MOCK_ANALOG,
  MOCK_ANALOG_EAN,
  MOCK_ANALOG_SKU_ID,
  MOCK_UNKNOWN_EAN,
} from "../src/shared/api/collection/mock/fixtures-scan";
import { formatEan } from "../src/shared/lib/barcode/ean";
import { openActiveList, skuRowLocator, t } from "./support/app";
import { activeRows, notMarkedRow, secondNotMarkedRow } from "./support/mock-data";

/** Код с неверной контрольной цифрой. */
const BROKEN_EAN = "4780000000400";
const ANALOG_TITLE = `${MOCK_ANALOG.brand ?? ""} ${String(MOCK_ANALOG.pack_qty)} ${t("app.pack_units.g")}`;
/** Строка SKU, к которому мок уже привязал штрихкод аналога. */
const analogRow = activeRows.find((row) => row.sku.id === MOCK_ANALOG_SKU_ID);

function required(value: string | null | undefined, what: string): string {
  if (!value) throw new Error(`Нет в фикстурах: ${what}`);
  return value;
}

/** Сканер из списка активного маркета: кнопка в поле поиска. Камеры в тестах нет — ручной ввод. */
async function openScanner(page: Page): Promise<void> {
  await openActiveList(page);
  await page.getByRole("button", { name: t("common.scan") }).click();
  await expect(page.getByRole("heading", { name: t("app.scan.title"), level: 1 })).toBeVisible();
}

async function enterEan(page: Page, ean: string): Promise<void> {
  await page.getByRole("textbox", { name: t("app.scan.manual_label") }).fill(ean);
  await page.getByRole("button", { name: t("app.scan.find") }).click();
}

function resultSheet(page: Page) {
  return page.getByRole("dialog");
}

test.describe("Сканер штрихкода (этап 2)", () => {
  test("без камеры — объяснение и ручной ввод; битый код не уходит на сервер", async ({ page }) => {
    await openScanner(page);
    await expect(
      page.getByRole("alert").filter({
        hasText: new RegExp(`${t("app.scan.denied_title")}|${t("app.scan.unavailable_title")}`),
      }),
    ).toBeVisible();

    await enterEan(page, BROKEN_EAN);
    await expect(page.getByText(t("app.scan.ean_invalid"))).toBeVisible();
    await expect(resultSheet(page)).toHaveCount(0);
  });

  test("код из корзины → «Найден в корзине KVI» → карточка этого SKU", async ({ page }) => {
    await openScanner(page);
    await enterEan(page, required(notMarkedRow.sku.ean, "штрихкод строки"));

    const sheet = resultSheet(page);
    await expect(sheet.getByText(t("app.scan.result.in_basket"))).toBeVisible();
    await expect(sheet.getByRole("heading", { name: notMarkedRow.sku.name })).toBeVisible();
    await expect(sheet).toContainText(formatEan(notMarkedRow.sku.ean ?? ""));
    await sheet.getByRole("button", { name: t("app.scan.result.open") }).click();

    await expect(
      page.getByRole("heading", { name: notMarkedRow.sku.name, level: 1 }),
    ).toBeVisible();
    await expect(page.getByRole("radio", { name: t("sku.analog") })).not.toBeChecked();
  });

  test("известный аналог → карточка в режиме «Аналог» с полями аналога", async ({ page }) => {
    const row = analogRow;
    if (!row) throw new Error(`Нет строки ${MOCK_ANALOG_SKU_ID} в фикстурах`);
    await openScanner(page);
    await enterEan(page, MOCK_ANALOG_EAN);

    const sheet = resultSheet(page);
    await expect(sheet.getByText(t("app.scan.result.analog"))).toBeVisible();
    await expect(sheet.getByRole("heading", { name: ANALOG_TITLE })).toBeVisible();
    await expect(sheet).toContainText(row.sku.name);
    await sheet.getByRole("button", { name: t("app.scan.result.open") }).click();

    await expect(page.getByRole("heading", { name: row.sku.name, level: 1 })).toBeVisible();
    await expect(page.getByRole("radio", { name: t("sku.analog") })).toBeChecked();
    await expect(page.getByRole("textbox", { name: t("sku.brand") })).toHaveValue(
      MOCK_ANALOG.brand ?? "",
    );
    await expect(page.getByRole("textbox", { name: t("sku.volume") })).toHaveValue(
      String(MOCK_ANALOG.pack_qty),
    );
    await expect(
      page.getByText(t("app.scan.card_barcode", { ean: formatEan(MOCK_ANALOG_EAN) })),
    ).toBeVisible();
  });

  test("неизвестный код → привязать как аналог; следующий скан находит его как аналог", async ({
    page,
  }) => {
    const target = secondNotMarkedRow;
    await openScanner(page);
    await enterEan(page, MOCK_UNKNOWN_EAN);

    const sheet = resultSheet(page);
    await expect(sheet.getByText(t("app.scan.result.not_found"))).toBeVisible();
    await expect(sheet.getByRole("heading", { name: t("app.scan.result.unknown") })).toBeVisible();
    const link = sheet.getByRole("button", { name: t("app.scan.result.link") });
    await expect(link).toBeDisabled();

    await sheet
      .getByRole("searchbox", { name: t("app.scan.result.pick_search") })
      .fill(target.sku.code);
    await sheet.getByRole("radio", { name: new RegExp(target.sku.name) }).check();
    await link.click();

    await expect(page.getByRole("heading", { name: target.sku.name, level: 1 })).toBeVisible();
    await expect(page.getByRole("radio", { name: t("sku.analog") })).toBeChecked();
    await expect(
      page.getByText(t("app.scan.card_barcode", { ean: formatEan(MOCK_UNKNOWN_EAN) })),
    ).toBeVisible();

    // «Назад» из карточки — к списку (сканер заменён карточкой); привязка запомнена мок-сервером.
    await page.goBack();
    await page.getByRole("button", { name: t("common.scan") }).click();
    await enterEan(page, MOCK_UNKNOWN_EAN);
    await expect(resultSheet(page).getByText(t("app.scan.result.analog"))).toBeVisible();
    await expect(resultSheet(page)).toContainText(target.sku.name);
  });

  test("без связи: объяснение и поиск кода по списку задания", async ({ page, context }) => {
    await openScanner(page);
    await context.setOffline(true);
    await enterEan(page, required(notMarkedRow.sku.ean, "штрихкод строки"));

    await expect(page.getByText(t("app.scan.offline_title"))).toBeVisible();
    await page.getByRole("button", { name: t("app.scan.search_in_list") }).click();

    await expect(page.getByRole("searchbox", { name: t("common.search") })).toHaveValue(
      notMarkedRow.sku.ean ?? "",
    );
    await expect(skuRowLocator(page, notMarkedRow)).toHaveCount(1);
    await context.setOffline(false);
  });

  test("«Ничего не найдено» в списке: «Сканировать» открывает сканер", async ({ page }) => {
    await openActiveList(page);
    await page.getByRole("searchbox", { name: t("common.search") }).fill("нет такого товара");
    await expect(page.getByText(t("app.sku.empty_title"))).toBeVisible();
    await page
      .getByRole("button", { name: t("common.scan"), exact: true })
      .last()
      .click();
    await expect(page.getByRole("heading", { name: t("app.scan.title"), level: 1 })).toBeVisible();
  });
});
