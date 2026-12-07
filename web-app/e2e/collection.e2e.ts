import { expect, test } from "@playwright/test";
import {
  filterSegment,
  openActiveList,
  priceRegExp,
  openTasks,
  skuRowLocator,
  t,
  taskCard,
} from "./support/app";
import {
  ACTIVE_TASK_ID,
  FIRST_CATEGORY_ID,
  MOCK_CATEGORIES,
  activeRows,
  notMarkedRow,
  previousPrice,
  secondNotMarkedRow,
} from "./support/mock-data";

/** Сколько строк уже отмечено в начале мока (`COLLECTED_AT_START`). */
const MARKED_AT_START = 38;
const SCROLL_STEP_PX = 400;
const SCROLL_RETRY_MS = 300;

test.describe("Мои задания и список SKU", () => {
  test("задания: назначенные и «Можно выбрать самому», активный маркет предлагает «Продолжить»", async ({
    page,
  }) => {
    await openTasks(page);
    await expect(page.getByRole("heading", { name: t("app.tasks.assigned") })).toBeVisible();
    await expect(page.getByRole("heading", { name: t("app.tasks.free_title") })).toBeVisible();
    await expect(taskCard(page, ACTIVE_TASK_ID)).toContainText(t("app.tasks.continue"));
    await expect(taskCard(page, ACTIVE_TASK_ID)).toContainText(
      t("common.progress", { done: MARKED_AT_START, total: activeRows.length }),
    );
  });

  test("«Продолжить» открывает список с категориями, прогрессом и фильтрами", async ({ page }) => {
    await openActiveList(page);
    await expect(
      page
        .getByText(t("common.progress", { done: MARKED_AT_START, total: activeRows.length }))
        .first(),
    ).toBeVisible();
    const [firstCategory] = MOCK_CATEGORIES;
    await expect(page.getByRole("heading", { level: 2, name: firstCategory?.name })).toBeVisible();
    for (const label of [
      t("common.all"),
      t("row_status.not_marked"),
      t("row_status.attention"),
      t("row_status.rework"),
    ]) {
      await expect(filterSegment(page, label)).toBeVisible();
    }
  });

  test("фильтр «Не отмечено» оставляет только неотмеченные строки", async ({ page }) => {
    await openActiveList(page);
    const rows = page.locator('[data-slot="sku-row"]');
    const attention = rows.filter({ hasText: t("row_status.attention") });
    await expect(attention.first()).toBeVisible();

    await filterSegment(page, t("row_status.not_marked")).click();
    await expect(page).toHaveURL(/status=not_marked/);
    await expect(attention).toHaveCount(0);
    await expect(rows.first()).toContainText(t("row_status.not_marked"));

    await filterSegment(page, t("row_status.attention")).click();
    await expect(rows.first()).toContainText(t("row_status.attention"));
  });

  test("поиск по названию и по коду SAP, «Сбросить поиск» возвращает список", async ({ page }) => {
    await openActiveList(page);
    const search = page.getByRole("searchbox", { name: t("common.search") });

    await search.fill(notMarkedRow.sku.code);
    await expect(page).toHaveURL(/q=/);
    await expect(skuRowLocator(page, notMarkedRow)).toHaveCount(1);
    await expect(page.locator('[data-slot="sku-row"]')).toHaveCount(1);

    await search.fill("нет такого товара");
    await expect(page.getByText(t("app.sku.empty_title"))).toBeVisible();
    await page.getByRole("button", { name: t("app.sku.reset_search") }).click();
    await expect(search).toHaveValue("");
    await expect(page.locator('[data-slot="sku-row"]').first()).toBeVisible();
  });

  test("«✓ Актуально» отмечает строку по прошлой цене", async ({ page }) => {
    await openActiveList(page);
    await page
      .getByRole("searchbox", { name: t("common.search") })
      .fill(secondNotMarkedRow.sku.code);
    const row = skuRowLocator(page, secondNotMarkedRow);
    await expect(row).toHaveCount(1);
    await row.getByRole("button", { name: t("row_status.actual") }).click();
    await expect(row.getByRole("button", { name: t("row_status.actual") })).toHaveCount(0);
    await expect(row).toContainText(t("row_status.actual"));
    await expect(row).toContainText(priceRegExp(previousPrice(secondNotMarkedRow)));
    await page.getByRole("searchbox", { name: t("common.search") }).clear();
    await expect(
      page
        .getByText(t("common.progress", { done: MARKED_AT_START + 1, total: activeRows.length }))
        .first(),
    ).toBeVisible();
  });

  test("«Остальные N — актуальны» отмечает всю категорию разом", async ({ page }) => {
    await openActiveList(page);
    const count = activeRows.filter(
      (row) => row.category_id === FIRST_CATEGORY_ID && row.status === "not_marked",
    ).length;
    const rest = page.getByRole("button", { name: t("app.sku.bulk_actual", { count }) });
    // Список виртуализирован: кнопка категории появляется, когда до неё докрутили.
    await expect(async () => {
      await page.mouse.wheel(0, SCROLL_STEP_PX);
      await expect(rest).toBeInViewport({ timeout: SCROLL_RETRY_MS });
    }).toPass();
    await rest.click();
    await expect(rest).toHaveCount(0);
    await expect(
      page
        .getByText(
          t("common.progress", { done: MARKED_AT_START + count, total: activeRows.length }),
        )
        .first(),
    ).toBeVisible();
  });
});
