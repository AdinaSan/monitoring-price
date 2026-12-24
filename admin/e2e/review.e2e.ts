import { expect, test, type Page } from "@playwright/test";
import type { TFunction } from "i18next";
import {
  openReviewMarket as openMarket,
  REVIEW_MARKET,
  reviewStep,
  type ReviewStepKey,
} from "./support/review";
import { ACCOUNTS, signIn } from "./support/session";

const SOUR_CREAM = "Сметана 20% 400 г";
const BUTTER = "Масло сливочное 82% 180 г";
const RETURN_ROW = "Молоко 3,2% 1 л";
const FIXED_PRICE = "19900";
/** Маркет Ташкента: его видит менеджер мока; 2 замечания, 1 товар не отмечен. */
const MANAGER_MARKET = "Сеть Б · Юнусабад";

/** Замечание: карточка или, после решения, одна строка. */
const remark = (page: Page, sku: string) => page.getByRole("article", { name: sku });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function expectStep(page: Page, t: TFunction, step: ReviewStepKey) {
  await expect(reviewStep(page, t, step)).toHaveAttribute("aria-current", "step");
}

/** Шаг 1: одну цену исправляем, другую подтверждаем; шаг 2: «Принять все». */
async function reviewRows(page: Page, t: TFunction) {
  await expectStep(page, t, "remarks");
  const first = remark(page, SOUR_CREAM);
  await expect(first.getByText(/Цена отличается от прошлой на/)).toBeVisible();
  await expect(first.getByText(t("review_screen.fact_our"))).toBeVisible();
  await first.getByRole("button", { name: t("review_screen.fix_price") }).click();
  await first.getByLabel(t("review_screen.fix_price_label")).fill(FIXED_PRICE);
  await first.getByRole("button", { name: t("actions.save") }).click();
  await expect(first.getByText(/^Цена исправлена: 19.900/)).toBeVisible();
  await remark(page, BUTTER)
    .getByRole("button", { name: t("review_screen.price_ok") })
    .click();
  await expect(page.getByText(t("review_steps.remarks_done")).first()).toBeVisible();
  await button(page, t("review_steps.next")).click();
  await expectStep(page, t, "clean");
  await page.getByRole("button", { name: /^Принять все/ }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Принято \d+$/ })).toBeVisible();
  await button(page, t("review_steps.next")).click();
  await expectStep(page, t, "result");
}

test.describe("Проверка по шагам (AD-15.01)", () => {
  test("суперадмин: замечания → принять все → «Утвердить маркет» одним действием", async ({
    page,
  }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await openMarket(page, t, REVIEW_MARKET.remarks);
    await reviewRows(page, t);
    await expect(button(page, t("review_screen.send_to_approval"))).toHaveCount(0);
    await button(page, t("review_screen.approve_market")).click();
    await expect(page.getByText(t("review_steps.approved_text"))).toBeVisible();
    await expect(page.getByRole("link", { name: t("review_screen.open_indexes") })).toBeVisible();
    await expect(button(page, t("review_steps.next_market"))).toBeVisible();
  });

  test("менеджер: передаёт готовый маркет на утверждение и идёт к следующему", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.manager);
    await openMarket(page, t, REVIEW_MARKET.ready);
    await expectStep(page, t, "result");
    await expect(button(page, t("review_screen.approve_market"))).toHaveCount(0);
    await button(page, t("review_screen.send_to_approval")).click();
    await expect(page.getByRole("status").filter({ hasText: /Передал\(а\) Малика/ })).toBeVisible();
    await button(page, t("review_steps.next_market")).click();
    await expect(page.getByRole("heading", { name: MANAGER_MARKET, exact: true })).toBeVisible();
    await expectStep(page, t, "remarks");
  });

  test("менеджер: товар не отмечен — маркет передаётся после подтверждения (Q-68)", async ({
    page,
  }) => {
    const t = await signIn(page, ACCOUNTS.manager);
    await openMarket(page, t, MANAGER_MARKET);
    await reviewRows(page, t);
    await expect(page.getByText(t("review_steps.ready_partial_send", { count: 1 }))).toBeVisible();
    await button(page, t("review_screen.send_to_approval")).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText(t("review_steps.partial_title", { count: 1 }));
    await dialog.getByRole("button", { name: t("review_screen.send_to_approval") }).click();
    await expect(page.getByText(t("review_screen.sent_done")).first()).toBeVisible();
    await expect(button(page, t("review_screen.send_to_approval"))).toHaveCount(0);
  });

  test("78 неотмеченных — одна свёрнутая строка на «Итоге»; сначала свои шаги", async ({
    page,
  }) => {
    const t = await signIn(page, ACCOUNTS.manager);
    await openMarket(page, t, REVIEW_MARKET.unfinished);
    await expect(page.getByText(t("row_status.not_marked"), { exact: true })).toHaveCount(0);
    await reviewStep(page, t, "result").click();
    await expect(page.getByText(t("review_steps.out_remarks", { count: 1 }))).toBeVisible();
    await expect(button(page, t("review_screen.send_to_approval"))).toHaveCount(0);
    await expect(page.getByText(t("row_status.not_marked"), { exact: true })).toHaveCount(0);
    await button(page, t("review_steps.not_marked_show", { count: 78 })).click();
    await expect(page.getByText(t("row_status.not_marked"), { exact: true })).toHaveCount(78);
  });

  test("возврат товара без замечаний оператору — с причиной и комментарием", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await openMarket(page, t, MANAGER_MARKET);
    await reviewStep(page, t, "clean").click();
    await button(page, t("review_steps.show_rows")).click();
    await page.getByRole("button", { name: new RegExp(`^${RETURN_ROW}`) }).click();
    const details = page.getByRole("dialog", { name: t("review_screen.details_title") });
    await details.getByRole("button", { name: t("review_screen.return"), exact: true }).click();
    const dialog = page.getByRole("dialog", { name: t("review_screen.return_title") });
    await dialog.getByRole("radio").first().check();
    await dialog.getByLabel(t("review_screen.comment")).fill("Сфотографируйте ценник целиком");
    await dialog.getByRole("button", { name: t("review.send_operator") }).click();
    await expect(dialog).toBeHidden();
    await page.keyboard.press("Escape");
    await expect(details).toBeHidden();
    // Возвращённый товар ждёт оператора на первом шаге.
    await reviewStep(page, t, "remarks").click();
    await expect(
      remark(page, RETURN_ROW).getByText(t("review_steps.decided_waiting")),
    ).toBeVisible();
  });

  test("маркет и шаг остаются в адресе и открываются после обновления страницы", async ({
    page,
  }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await openMarket(page, t, REVIEW_MARKET.remarks);
    await expect(page).toHaveURL(/[?&]market=.*step=remarks/);
    await reviewStep(page, t, "clean").click();
    await expect(page).toHaveURL(/step=clean/);
    await page.reload();
    await expect(
      page.getByRole("heading", { name: REVIEW_MARKET.remarks, exact: true }),
    ).toBeVisible();
    await expectStep(page, t, "clean");
  });

  test("утверждающий утверждает переданный маркет (четыре глаза)", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.approver);
    await openMarket(page, t, REVIEW_MARKET.sent);
    await expectStep(page, t, "result");
    await button(page, t("review_screen.approve_market")).click();
    await expect(
      page.getByRole("status").filter({ hasText: t("review_steps.approved_text") }),
    ).toBeVisible();
  });

  test("утверждённый маркет: те же шаги, только просмотр", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await openMarket(page, t, REVIEW_MARKET.approved);
    await expect(page.getByText(t("review_steps.approved_text"))).toBeVisible();
    await reviewStep(page, t, "remarks").click();
    await expect(remark(page, SOUR_CREAM)).toBeVisible();
    await expect(button(page, t("review_screen.price_ok"))).toHaveCount(0);
    await reviewStep(page, t, "clean").click();
    await expect(page.getByRole("button", { name: /^Принять все/ })).toHaveCount(0);
  });

  test("фото строки открывается в просмотре, товар и оператор — на своих экранах", async ({
    page,
  }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await openMarket(page, t, REVIEW_MARKET.remarks);
    await remark(page, SOUR_CREAM)
      .getByRole("button", { name: t("review_screen.photo_of", { name: SOUR_CREAM }) })
      .first()
      .click();
    const viewer = page.getByRole("dialog", { name: t("photos_screen.viewer_title") });
    await expect(viewer.getByText(SOUR_CREAM)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(viewer).toBeHidden();

    await remark(page, SOUR_CREAM).getByRole("link", { name: SOUR_CREAM }).click();
    await expect(page.getByRole("dialog", { name: t("catalog.edit_title") })).toBeVisible();

    await openMarket(page, t, REVIEW_MARKET.remarks);
    await page.locator('section a[href^="/operators/"]').first().click();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page).toHaveURL(/\/operators\/[\w-]+/);
  });

  test("утверждающему имена, куда ему нельзя, показаны текстом; «Спасибо» не предлагаем", async ({
    page,
  }) => {
    const t = await signIn(page, ACCOUNTS.approver);
    await openMarket(page, t, REVIEW_MARKET.sent);
    await expect(
      page.locator('main a[href^="/operators/"], main a[href^="/settings/"]'),
    ).toHaveCount(0);
    await reviewStep(page, t, "clean").click();
    await button(page, t("review_steps.show_rows")).click();
    await page.getByRole("button", { name: new RegExp(`^${RETURN_ROW}`) }).click();
    await expect(page.getByText(t("review_screen.history"), { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: t("review_screen.thanks") })).toHaveCount(0);
  });

  test("телефон: список → маркет → «Все маркеты», главная кнопка всегда на экране", async ({
    page,
  }) => {
    test.skip(test.info().project.name !== "mobile", "только телефон");
    const t = await signIn(page, ACCOUNTS.superadmin);
    await openMarket(page, t, REVIEW_MARKET.remarks);
    await expect(page.getByRole("navigation", { name: t("review_screen.markets") })).toHaveCount(0);
    await expect(button(page, t("review_steps.next"))).toBeInViewport();
    await reviewStep(page, t, "clean").click();
    await expect(page.getByRole("button", { name: /^Принять все/ })).toBeInViewport();
    await button(page, t("review_screen.back_to_markets")).click();
    await expect(page.getByRole("navigation", { name: t("review_screen.markets") })).toBeVisible();
  });
});
