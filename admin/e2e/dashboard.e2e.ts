import { expect, test } from "@playwright/test";
import { openAnalytics } from "./support/dashboard";
import { pick } from "./support/pick";
import { ACCOUNTS, signIn } from "./support/session";

/** Адрес «Проверки» с открытым маркетом. */
const REVIEW_MARKET_URL = /\/review\?.*wave=[\w-]+&market=[\w-]+/;

test.describe("Дашборд (AD-5.06)", () => {
  test("плитка «Ждут проверки» открывает первый маркет в «Проверке»", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.manager);
    await page.goto("/");
    const tile = page.getByRole("region", { name: t("dashboard_screen.tile_review") });
    await tile.getByRole("link", { name: t("dashboard_screen.tile_review_action") }).click();
    await expect(page).toHaveURL(REVIEW_MARKET_URL);
  });

  test("утверждающий видит «Ждут утверждения»", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.approver);
    await page.goto("/");
    await expect(
      page.getByRole("region", { name: t("dashboard_screen.tile_approve") }),
    ).toBeVisible();
    await expect(page.getByRole("region", { name: t("dashboard_screen.tile_review") })).toHaveCount(
      0,
    );
  });

  test("«Сборы сейчас» ведут в «Проверку», «Требуют внимания» и снятие блокировки", async ({
    page,
  }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await page.goto("/");
    const running = page.locator("section", {
      has: page.getByRole("heading", { name: t("dashboard_screen.running_title") }),
    });
    await expect(running.getByRole("link").first()).toHaveAttribute("href", /\/review\?wave=/);
    await expect(page.getByText(t("dashboard_screen.kind_not_collected")).first()).toBeVisible();

    const unlock = page.getByRole("button", { name: t("dashboard_screen.unlock"), exact: true });
    await expect(unlock).toHaveCount(2);
    await unlock.first().click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: t("dashboard_screen.unlock"), exact: true })
      .click();
    await expect(unlock).toHaveCount(1);
  });

  test("графики свёрнуты, раскрываются и остаются открытыми; ячейка матрицы ведёт на маркет", async ({
    page,
  }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await page.goto("/");
    await expect(
      page.getByRole("region", { name: t("dashboard_screen.tile_review") }),
    ).toBeVisible();
    await expect(page.getByText(t("dashboard_screen.matrix_title"), { exact: true })).toHaveCount(
      0,
    );
    await openAnalytics(page, t);
    await expect(page.getByText(t("dashboard_screen.coverage_title")).first()).toBeVisible();
    await page.reload();
    await expect(page.getByText(t("dashboard_screen.matrix_title"), { exact: true })).toBeVisible();

    const status = t("market_status.approved");
    await page
      .getByRole("link", { name: new RegExp(`: ${status}$`) })
      .first()
      .click();
    await expect(page).toHaveURL(REVIEW_MARKET_URL);
  });

  test("менеджер без сборов в своём регионе видит «Сейчас сборов нет»", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.fergana);
    await page.goto("/");
    await expect(page.getByText(t("dashboard_screen.empty_title")).first()).toBeVisible();
  });

  test("имена на дашборде ведут на свои экраны: оператор, корзина, товар", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await page.goto("/");
    const live = page.getByRole("listitem").filter({
      has: page.getByRole("button", { name: t("dashboard_screen.unlock"), exact: true }),
    });
    const operator = live.first().getByRole("link").first();
    const name = await operator.innerText();
    await operator.click();
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();

    await page.goto("/");
    await openAnalytics(page, t);
    await page.getByRole("link", { name: "KVI", exact: true }).first().click();
    await expect(page).toHaveURL(/\/settings\/baskets\/[\w-]+/);
  });

  test("период сверху: неделя и длина графиков меняют строки виджетов и остаются в адресе", async ({
    page,
  }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await page.goto("/");
    await openAnalytics(page, t);
    const line = (type: "wave_coverage" | "basket_cost") =>
      page
        .getByRole("region", { name: t(`widgets.${type}.title`), exact: true })
        .locator("[data-filter-line]");
    await pick(page, t("dashboard_screen.week_title"), /неделя 48/);
    await expect(page).toHaveURL(/week=2026-48/);
    await expect(line("wave_coverage")).toContainText("ноя");

    await pick(page, t("dashboard_screen.trend_title"), t("widgets.line.weeks", { count: 26 }));
    await expect(page).toHaveURL(/trend=26/);
    await expect(line("basket_cost")).toContainText(t("widgets.line.weeks", { count: 26 }));

    await page.reload();
    await expect(line("basket_cost")).toContainText(t("widgets.line.weeks", { count: 26 }));
  });
});
