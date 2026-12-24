import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { openAnalytics } from "./support/dashboard";
import { ACCOUNTS, signIn } from "./support/session";

/** Разделы админки для проверки доступности (AD-6.03): WCAG 2.2 A/AA через axe-core. */
const PAGES = [
  "/",
  "/widgets",
  "/review",
  "/export",
  "/photos",
  "/photos?view=sku",
  "/operators",
  "/operators/0194a1b2-7c3d-7e8f-9a0b-000900000100",
  "/indexes",
  "/indexes?tab=categories",
  "/indexes?tab=median",
  "/indexes?tab=history",
  "/indexes/history/import",
  "/profile",
  "/settings/baskets",
  "/settings/skus",
  "/settings/competitors",
  "/settings/competitors/import",
  "/settings/our-stores",
  "/settings/our-stores/import",
  "/settings/regions",
  "/settings/parameters",
  "/settings/metrics",
  "/settings/bot",
  "/settings/roles",
  "/settings/roles?tab=operators",
  "/help/start",
  "/help/scenario",
  "/help/testing",
  "/help/operator",
] as const;
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
/** Панель инструментов dev-сервера Vite — не часть приложения. */
const DEV_OVERLAY = "devframes-dock-embedded";

function axe(page: Page) {
  return new AxeBuilder({ page }).withTags(WCAG_TAGS).exclude(DEV_OVERLAY);
}

async function violationsOf(page: Page): Promise<string[]> {
  const { violations } = await axe(page).analyze();
  return violations.map(
    (item) =>
      `${item.id}: ${item.help} → ${item.nodes
        .slice(0, 3)
        .map((node) => node.target.join(" "))
        .join(" | ")}`,
  );
}

test("страница входа без нарушений доступности", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("button").first()).toBeVisible();
  const { violations } = await axe(page).analyze();
  expect(violations.map((item) => `${item.id}: ${item.help}`)).toEqual([]);
});

for (const path of PAGES) {
  test(`${path}: без нарушений доступности`, async ({ page }) => {
    await signIn(page, ACCOUNTS.superadmin);
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(await violationsOf(page)).toEqual([]);
  });
}

test("/ с раскрытыми «Графиками и виджетами»: без нарушений доступности", async ({ page }) => {
  const t = await signIn(page, ACCOUNTS.superadmin);
  await page.goto("/");
  await openAnalytics(page, t);
  await page.waitForLoadState("networkidle");
  expect(await violationsOf(page)).toEqual([]);
});
