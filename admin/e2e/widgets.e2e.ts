import { expect, test, type Page } from "@playwright/test";
import type { TFunction } from "i18next";
import { LAYOUTS_STORAGE_KEY } from "../src/shared/api/mock/widgets-layouts";
import { openAnalytics } from "./support/dashboard";
import { ACCOUNTS, signIn } from "./support/session";

/** Виджеты дашборда в разделе «Мои виджеты» — в порядке раскладки. */
function dashboardWidgets(page: Page) {
  return page.locator("section[aria-labelledby='dashboard-widgets-title'] [data-widget-id]");
}

function widget(page: Page, t: TFunction, type: string) {
  return page.getByRole("region", { name: t(`widgets.${type}.title`), exact: true });
}

/** Карточка каталога: на десктопе настройки — колонкой справа, на телефоне — в шторке. */
async function openCatalogCard(page: Page, t: TFunction, type: string) {
  await page
    .getByRole("button", { name: t(`widgets.${type}.title`) })
    .first()
    .click();
}

test.describe("Каталог виджетов и настраиваемый дашборд (AD-7.01, AD-7.02)", () => {
  test("добавить виджет из каталога: без SKU нельзя, с SKU — на дашборд", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await page.goto("/");
    await openAnalytics(page, t);
    await page.getByRole("link", { name: t("common.add_widget") }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: t("widgets.catalog_title") }),
    ).toBeVisible();

    const card = page.getByRole("button", { name: t("widgets.sku_price_history.title") }).first();
    await expect(card).toContainText(t("widgets.sku_price_history.description"));
    await expect(card).toContainText(t("widgets.sku_price_history.example"));
    await openCatalogCard(page, t, "sku_price_history");
    const add = page.getByRole("button", { name: t("widgets.add_to_dashboard") });
    await add.click();
    await expect(page.getByText(t("widgets.sku.required")).first()).toBeVisible();
    await expect(page).toHaveURL(/\/widgets/);

    await page.getByRole("searchbox", { name: t("widgets.sku.search") }).fill("Молоко");
    await page
      .getByRole("button", { name: /Молоко 3,2% 1 л/ })
      .first()
      .click();
    await expect(page.getByRole("button", { name: t("widgets.sku.change") })).toBeVisible();
    await add.click();

    await expect(page).not.toHaveURL(/\/widgets/);
    const added = widget(page, t, "sku_price_history");
    await expect(added).toBeVisible();
    await expect(added.getByText(t("widgets.sku_price_history.caption"))).toBeVisible();
    await expect(added.locator("[data-filter-line]")).toContainText("Молоко 3,2% 1 л");
    await expect(added.locator("[data-filter-line]")).toContainText(
      t("widgets.line.weeks", { count: 12 }),
    );
    await expect(dashboardWidgets(page).last()).toHaveAttribute(
      "aria-label",
      t("widgets.sku_price_history.title"),
    );
  });

  test("пустой виджет объясняет причину и открывает настройки", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await page.goto("/");
    await openAnalytics(page, t);
    await page.getByRole("link", { name: t("common.add_widget") }).click();
    await openCatalogCard(page, t, "sku_price_history");
    await page.getByRole("searchbox", { name: t("widgets.sku.search") }).fill("Молоко");
    await page
      .getByRole("button", { name: /Молоко 3,2% 1 л/ })
      .first()
      .click();
    // «Сеть А» этот товар не продаёт — виджет будет пустым.
    await page.getByLabel(t("widgets.filter.chain_id"), { exact: true }).click();
    await page.getByRole("option", { name: "Сеть А", exact: true }).click();
    await page.getByRole("button", { name: t("widgets.add_to_dashboard") }).click();

    const added = widget(page, t, "sku_price_history");
    await expect(added.getByText(t("widgets.empty.no_selection_data.title"))).toBeVisible();
    await expect(added.locator("[data-filter-line]")).toContainText("Сеть А");
    // С клавиатуры: на телефоне кнопку может накрывать уведомление «Виджет добавлен».
    await added.getByRole("button", { name: t("widgets.empty.action") }).press("Enter");
    await expect(
      page.getByRole("dialog").getByText(t("widgets.hint.weeks"), { exact: true }),
    ).toBeVisible();
  });

  test("на карточке: шире и уже, ряд перестраивается, размер переживает перезагрузку", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "на телефоне виджеты во всю ширину, размер меняется в меню");
    const t = await signIn(page, ACCOUNTS.superadmin);
    await page.goto("/");
    await openAnalytics(page, t);
    const coverage = widget(page, t, "wave_coverage");
    const regions = widget(page, t, "region_comparison");
    // Треть и половина ряда вместе занимают его целиком: 5 + 7 колонок.
    await expect(coverage).toHaveAttribute("data-columns", "5");
    await expect(regions).toHaveAttribute("data-columns", "7");
    await expect(async () => {
      const [left, right] = [await coverage.boundingBox(), await regions.boundingBox()];
      expect(left?.y).toBe(right?.y);
      expect(left?.height).toBe(right?.height);
    }).toPass();

    const wider = coverage.getByRole("button", {
      name: `${t("widgets.wider")}: ${t("widgets.wave_coverage.title")}`,
    });
    await coverage.hover();
    await wider.click();
    await expect(coverage).toHaveAttribute("data-columns", "6");
    await wider.click();
    await expect(coverage).toHaveAttribute("data-size", "full");
    await expect(wider).toBeDisabled();
    // «Ход сбора» занял ряд, «Сравнение регионов» встало в пару со следующим виджетом.
    await expect(regions).toHaveAttribute("data-columns", "6");

    // Экран меняется сразу, а сохранение ещё идёт — перезагружаем, когда раскладка записана.
    await expect
      .poll(() => page.evaluate((key) => localStorage.getItem(key), LAYOUTS_STORAGE_KEY))
      .toMatch(/"wave_coverage","size":"full"/);
    await page.reload();
    await expect(coverage).toHaveAttribute("data-size", "full");
  });

  test("меню карточки: размер, порядок, убрать; сброс — в меню набора", async ({
    page,
    isMobile,
  }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await page.goto("/");
    await openAnalytics(page, t);
    const coverage = widget(page, t, "wave_coverage");
    const title = t("widgets.wave_coverage.title");
    const choose = async (menu: string, item: string) => {
      await page.getByRole("button", { name: menu, exact: true }).click();
      await page.getByRole(isMobile ? "button" : "menuitem", { name: item, exact: true }).click();
    };
    const card = t("widgets.toolbar", { title });
    await expect(coverage).toHaveAttribute("data-size", "narrow");

    await choose(
      card,
      t("widgets.size_option", { size: t("widgets.size.full").toLocaleLowerCase() }),
    );
    await expect(coverage).toHaveAttribute("data-size", "full");

    await choose(card, t("widgets.move_down"));
    await expect(dashboardWidgets(page).nth(1)).toHaveAttribute("aria-label", title);

    await choose(card, t("widgets.customize"));
    const settings = page.getByRole("dialog");
    await expect(settings).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(settings).toHaveCount(0);

    await choose(card, t("widgets.remove"));
    await expect(coverage).toHaveCount(0);
    await expect(page.getByText(t("widgets.removed"))).toBeVisible();

    await choose(t("widgets.section_menu"), t("widgets.reset_menu"));
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: t("widgets.reset"), exact: true })
      .click();
    await expect(coverage).toHaveAttribute("data-size", "narrow");
    await expect(dashboardWidgets(page).first()).toHaveAttribute("aria-label", title);
  });
});
