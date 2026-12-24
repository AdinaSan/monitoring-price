import { expect, test } from "@playwright/test";
import { ACCOUNTS, signIn } from "./support/session";

/** «Обучение»: статьи открываются из шапки, PDF скачивается, статья роли помечена. */
test("из шапки открывается «Обучение», статья роли помечена, PDF скачивается", async ({
  page,
  isMobile,
}) => {
  const t = await signIn(page, ACCOUNTS.manager);
  await page
    .getByRole("link", { name: t("help.open") })
    .first()
    .click();
  const menu = page.getByRole("navigation", { name: t("help.title") });
  await expect(menu).toBeVisible();
  if (!isMobile) {
    // На десктопе сразу открывается первая статья: пустой раздел — ошибка.
    await expect(page).toHaveURL(/\/help\/start/);
    await expect(
      page.getByRole("heading", { level: 1, name: t("help.articles.start") }),
    ).toBeVisible();
  }
  await menu.getByRole("link", { name: new RegExp(t("help.articles.operator")) }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: t("help.articles.operator") }),
  ).toBeVisible();
  await expect(page.getByRole("img").first()).toBeVisible();
  const pdf = page.getByRole("link", { name: t("help.download_pdf") });
  const href = await pdf.getAttribute("href");
  expect(href).toBe("/help/pdf/ru/operator.pdf");
  const response = await page.request.get(href ?? "");
  expect(response.ok()).toBe(true);
  expect(response.headers()["content-type"]).toContain("pdf");
  if (!isMobile) {
    await expect(menu.getByText(t("help.for_your_role"))).toBeVisible();
  }
});
