import { expect, test, type Page } from "@playwright/test";
import type { TFunction } from "i18next";
import { ACCOUNTS, signIn } from "./support/session";

/** Маркеты мока (`src/shared/api/mock/review-seed.ts`). */
const INCOMPLETE = "Сеть Б · Юнусабад";
const COMPLETE = "Сеть Б · Сиаб";
const SENT = "Havas · Сергели";
const ATTENTION_ROWS = ["Сметана 20% 400 г", "Масло сливочное 82% 180 г"];
const RETURN_ROW = "Молоко 3,2% 1 л";
const FIXED_PRICE = "19900";

async function openMarket(page: Page, name: string) {
  await page.goto("/review");
  await page.getByRole("button", { name: new RegExp(`^${name}`) }).click();
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
}

/** Карточка строки с замечанием. */
function remark(page: Page, sku: string) {
  return page.getByRole("article", { name: sku });
}

async function acceptClean(page: Page, t: TFunction) {
  await page.getByRole("button", { name: /^Принять без замечаний/ }).click();
  await expect(
    page.getByText(t("review_screen.bulk_accepted", { count: 0 }).slice(0, -1)),
  ).toBeVisible();
}

test.describe("Проверка и утверждение (AD-12.01)", () => {
  test("строки без замечаний принимаются одной кнопкой; замечания — по одной, с причиной и нашей ценой", async ({
    page,
  }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await openMarket(page, COMPLETE);
    await expect(page.getByText(/Потом посмотрите 2 строки с замечанием/)).toBeVisible();
    await acceptClean(page, t);
    await expect(page.getByText(/Осталось посмотреть 2 строки с замечанием/)).toBeVisible();

    const first = remark(page, ATTENTION_ROWS[0] ?? "");
    await expect(first.getByText(/Цена отличается от прошлой на/)).toBeVisible();
    await expect(first.getByText(t("review_screen.fact_our"))).toBeVisible();
    await first.getByRole("button", { name: t("review_screen.fix_price") }).click();
    await first.getByLabel(t("review_screen.fix_price_label")).fill(FIXED_PRICE);
    await first.getByRole("button", { name: t("actions.save") }).click();
    await expect(first.getByText(t("review_screen.accepted_tag"))).toBeVisible();

    await remark(page, ATTENTION_ROWS[1] ?? "")
      .getByRole("button", { name: t("review_screen.price_ok") })
      .click();
    // Суперадмин утверждает готовый маркет сам, без отдельной передачи (Q-62).
    await expect(
      page.getByRole("button", { name: t("review_screen.send_to_approval") }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: t("review_screen.approve_market") }).click();
    await expect(page.getByText(t("review_screen.approved_done"), { exact: true })).toBeVisible();
  });

  test("маркет с неотмеченными товарами нельзя передать, причина написана (Q-51)", async ({
    page,
  }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await openMarket(page, INCOMPLETE);
    await acceptClean(page, t);
    for (const sku of ATTENTION_ROWS) {
      await remark(page, sku)
        .getByRole("button", { name: t("review_screen.price_ok") })
        .click();
    }
    await expect(page.getByText(t("review_screen.block_rows_not_marked"))).toBeVisible();
    await expect(page.getByRole("button", { name: t("review_screen.approve_market") })).toHaveCount(
      0,
    );
    await expect(
      page.getByRole("region", { name: t("review_screen.section_not_marked") }),
    ).toBeVisible();
  });

  test("возврат строки оператору с причиной и комментарием", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await openMarket(page, INCOMPLETE);
    await page.getByRole("button", { name: new RegExp(`^${RETURN_ROW}`) }).click();
    await page
      .getByRole("button", { name: t("review_screen.return"), exact: true })
      .last()
      .click();
    const dialog = page.getByRole("dialog", { name: t("review_screen.return_title") });
    await dialog.getByRole("radio").first().check();
    await dialog.getByLabel(t("review_screen.comment")).fill("Сфотографируйте ценник целиком");
    await dialog.getByRole("button", { name: t("review.send_operator") }).click();
    await expect(dialog).toBeHidden();
    // На телефоне подробности строки открыты шторкой поверх списка — закрываем её.
    await page.keyboard.press("Escape");
    await expect(
      page
        .getByRole("region", { name: t("review_screen.section_rework") })
        .getByText(RETURN_ROW, { exact: true }),
    ).toBeVisible();
  });

  test("выбранный маркет остаётся в адресе и открывается после обновления страницы", async ({
    page,
  }) => {
    await signIn(page, ACCOUNTS.superadmin);
    await openMarket(page, COMPLETE);
    await expect(page).toHaveURL(/[?&]market=/);
    await page.reload();
    await expect(page.getByRole("heading", { name: COMPLETE, exact: true })).toBeVisible();
  });

  test("утверждающий утверждает переданный маркет (четыре глаза)", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.approver);
    await openMarket(page, SENT);
    await page.getByRole("button", { name: t("review_screen.approve"), exact: true }).click();
    await expect(page.getByText(t("review_screen.approved_done"), { exact: true })).toBeVisible();
    await expect(
      page.getByRole("status").filter({ hasText: t("review_screen.approved_note") }),
    ).toBeVisible();
  });

  test("фото строки открывается в просмотре, товар и оператор — на своих экранах", async ({
    page,
  }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await openMarket(page, COMPLETE);
    const [sku = ""] = ATTENTION_ROWS;
    await remark(page, sku)
      .getByRole("button", { name: t("review_screen.photo_of", { name: sku }) })
      .first()
      .click();
    const viewer = page.getByRole("dialog", { name: t("photos_screen.viewer_title") });
    await expect(viewer.getByText(sku)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(viewer).toBeHidden();

    await remark(page, sku).getByRole("link", { name: sku }).click();
    await expect(page.getByRole("dialog", { name: t("catalog.edit_title") })).toBeVisible();

    await openMarket(page, COMPLETE);
    await page.locator('section a[href^="/operators/"]').first().click();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page).toHaveURL(/\/operators\/[\w-]+/);
  });

  test("утверждающему имена, куда ему нельзя, показаны текстом; «Спасибо» не предлагаем", async ({
    page,
  }) => {
    const t = await signIn(page, ACCOUNTS.approver);
    await openMarket(page, SENT);
    await expect(
      page.locator('main a[href^="/operators/"], main a[href^="/settings/"]'),
    ).toHaveCount(0);
    await page.getByRole("button", { name: new RegExp(`^${RETURN_ROW}`) }).click();
    await expect(page.getByText(t("review_screen.history"), { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: t("review_screen.thanks") })).toHaveCount(0);
  });
});
