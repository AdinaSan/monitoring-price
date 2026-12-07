import { expect, test, type Page } from "@playwright/test";
import type { TFunction } from "i18next";
import { ACCOUNTS, signIn } from "./support/session";

/** Маркеты мока (`src/shared/api/mock/review-seed.ts`). */
const INCOMPLETE = "Сеть Б · Юнусабад";
const COMPLETE = "Сеть Б · Сиаб";
const SENT = "Havas · Сергели";
const ATTENTION_ROWS = ["Сметана 20% 400 г", "Масло сливочное 82% 180 г"];
const RETURN_ROW = "Молоко 2,5% 0,9 л";

async function openMarket(page: Page, name: string) {
  await page.goto("/review");
  await page.getByText(name, { exact: true }).first().click();
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
}

async function openRow(page: Page, sku: string) {
  await page.getByText(sku, { exact: true }).first().click();
}

/** Кнопка действия строки: в панели справа (десктоп) или в шторке (телефон) — ищем последнюю видимую. */
function rowAction(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true }).last();
}

async function acceptRow(page: Page, t: TFunction, sku: string) {
  await openRow(page, sku);
  await rowAction(page, t("review_screen.accept")).click();
  await expect(page.getByText(sku, { exact: true }).first()).toBeVisible();
  await page.keyboard.press("Escape");
}

test.describe("Проверка и утверждение (AD-6.01)", () => {
  test("маркет с неотмеченными SKU нельзя передать (Q-51)", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await openMarket(page, INCOMPLETE);
    await expect(page.getByText(t("review_screen.block_rows_not_marked"))).toBeVisible();
    await expect(
      page.getByRole("button", { name: t("review_screen.send_to_approval") }),
    ).toBeDisabled();
  });

  test("возврат строки с причиной и комментарием", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await openMarket(page, INCOMPLETE);
    await openRow(page, RETURN_ROW);
    await rowAction(page, t("review_screen.return")).click();
    const dialog = page.getByRole("dialog", { name: t("review_screen.return_title") });
    await dialog.getByRole("radio").first().check();
    await dialog.getByLabel(t("review_screen.comment")).fill("Сфотографируйте ценник целиком");
    await dialog.getByRole("button", { name: t("review.send_operator") }).click();
    await expect(dialog).toBeHidden();
    await page.keyboard.press("Escape");
    await page.getByRole("radio", { name: t("review_screen.filter_rework") }).click();
    await expect(page.getByText(RETURN_ROW, { exact: true }).first()).toBeVisible();
  });

  test("приняли «Внимание» — маркет передаётся на утверждение", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await openMarket(page, COMPLETE);
    await expect(page.getByText(t("review_screen.block_rows_need_attention"))).toBeVisible();
    for (const sku of ATTENTION_ROWS) await acceptRow(page, t, sku);
    await page.getByRole("button", { name: t("review_screen.send_to_approval") }).click();
    await expect(page.getByText(t("review_screen.sent_done"))).toBeVisible();
  });

  test("утверждающий утверждает переданный маркет (четыре глаза)", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.approver);
    await openMarket(page, SENT);
    await page.getByRole("button", { name: t("review_screen.approve"), exact: true }).click();
    await expect(page.getByText(t("review_screen.approved_done"))).toBeVisible();
  });
});
