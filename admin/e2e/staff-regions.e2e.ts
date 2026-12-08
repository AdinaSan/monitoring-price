import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { ACCOUNTS, signIn } from "./support/session";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
/** Панель инструментов dev-сервера Vite — не часть приложения. */
const DEV_OVERLAY = "devframes-dock-embedded";
const FERGANA = "Ферганская обл.";
const SAMARKAND = "Самаркандская обл.";

test.describe("Регионы сотрудника: мультивыбор с поиском", () => {
  test("поиск по узбекскому названию, чипы, «Все регионы» прячет список", async ({ page }) => {
    const mobile = test.info().project.name === "mobile";
    const t = await signIn(page, ACCOUNTS.superadmin);
    await page.goto("/settings/roles");
    await page
      .getByRole("button", { name: t("staff.add") })
      .first()
      .click();
    const dialog = page.getByRole("dialog", { name: t("staff.create_title") });
    const field = dialog.getByRole(mobile ? "button" : "combobox", {
      name: new RegExp(`^${t("staff.regions_label")}`),
    });
    await field.click();

    const search = page.getByPlaceholder(t("select.search"));
    await search.fill("farg'");
    await expect(page.getByRole("option")).toHaveCount(1);
    await page.getByRole("option", { name: FERGANA }).click();
    await search.fill("");
    await page.getByRole("option", { name: SAMARKAND }).click();
    await expect(page.getByText(t("select.selected_count", { count: 2 }))).toBeVisible();

    if (!mobile) {
      const { violations } = await new AxeBuilder({ page })
        .withTags(WCAG_TAGS)
        .exclude(DEV_OVERLAY)
        .analyze();
      expect(violations.map((item) => `${item.id}: ${item.help}`)).toEqual([]);
    }

    if (mobile) await page.getByRole("button", { name: t("select.done") }).click();
    else await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: t("select.remove_item", { item: FERGANA }) }),
    ).toBeVisible();

    await dialog.getByRole("checkbox", { name: new RegExp(`^${t("staff.all_regions")}`) }).click();
    await expect(field).toBeHidden();
  });
});
