import { expect, test, type Page } from "@playwright/test";
import { ACCOUNTS, signIn } from "./support/session";

/** Корзина и регион мока для загрузки прошлой волны. */
const KVI_NAME = "KVI — ключевые товары";
const SAMARKAND = "Самаркандская обл.";
/** Строк «сеть × регион» у KVI недели 49 в моке: 5 сетей × (2 региона + все регионы). */
const KVI_SNAPSHOTS = 15;
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/**
 * Выбор в ResponsiveSelect: на десктопе — combobox и option, на телефоне — шторка с радио
 * (короткий список) или с поиском и option (длинный список).
 */
async function pick(page: Page, title: string, option: string) {
  const mobile = test.info().project.name === "mobile";
  await page.getByRole(mobile ? "button" : "combobox", { name: new RegExp(`^${title}`) }).click();
  const choice = { name: option, exact: true };
  await page.getByRole("option", choice).or(page.getByRole("radio", choice)).click();
}

test.describe("Индексы (AD-11.01–11.03)", () => {
  test("PI по конкурентам и корзинам, черновик, отчёты, медиана и пересчёт", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await page.goto("/indexes");
    await expect(
      page.getByRole("heading", { name: t("indexes.by_chain_title", { number: 49 }) }),
    ).toBeVisible();
    await expect(page.getByText(t("indexes.unapproved_title"))).toBeVisible();
    await expect(page.getByText(t("indexes.tag_imported")).first()).toBeVisible();

    await page.getByRole("button", { name: t("indexes.show_draft") }).click();
    await expect(page).toHaveURL(/draft=1/);
    await expect(page.getByText(t("indexes.tag_draft")).first()).toBeVisible();
    await expect(page.getByText(t("indexes.unapproved_title"))).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: new RegExp(t("indexes.top_title")) }),
    ).toBeVisible();

    await page.getByRole("tab", { name: t("indexes.tab_categories") }).click();
    await expect(page.getByRole("heading", { name: t("indexes.report_title") })).toBeVisible();
    await page.getByRole("radio", { name: t("indexes.group_km") }).click();
    await expect(page.getByText(t("indexes.km_label", { number: 1 })).first()).toBeVisible();

    await page.getByRole("tab", { name: t("indexes.tab_median") }).click();
    await expect(page.getByRole("heading", { name: t("indexes.median_title") })).toBeVisible();
    await expect(page.getByText(t("indexes.pi_median_total"), { exact: true })).toBeVisible();

    await page.getByRole("tab", { name: t("indexes.tab_competitors") }).click();
    await page.getByRole("button", { name: t("indexes.recalc") }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: t("indexes.recalc") })
      .click();
    await expect(page.getByText(t("indexes.recalc_done", { count: KVI_SNAPSHOTS }))).toBeVisible();
  });

  test("менеджер видит индексы без «Пересчитать» и без загрузки прошлых волн", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.manager);
    await page.goto("/indexes?tab=history");
    await expect(page.getByRole("heading", { name: t("indexes.history_title") })).toBeVisible();
    await expect(page.getByText("KVI 16.11.2026.xlsx").first()).toBeVisible();
    await expect(page.getByRole("link", { name: t("indexes.history_upload") })).toHaveCount(0);
    await expect(page.getByRole("button", { name: t("indexes.recalc") })).toHaveCount(0);
  });

  test("загрузка прошлой волны: файл → отчёт → применение → в списке; удаление", async ({
    page,
  }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await page.goto("/indexes?tab=history");
    await page.getByRole("link", { name: t("indexes.history_upload") }).click();
    await expect(page.getByRole("heading", { name: t("xlsx_import.title_history") })).toBeVisible();

    await pick(page, t("xlsx_import.f_basket"), KVI_NAME);
    await pick(page, t("xlsx_import.f_region"), SAMARKAND);
    await page.getByTestId("xlsx-input").setInputFiles({
      name: "kvi-samarkand-past.xlsx",
      mimeType: XLSX_MIME,
      buffer: Buffer.from("data"),
    });
    await expect(page.getByText(t("xlsx_import.history_unknown"))).toBeVisible();
    await page.getByRole("button", { name: t("xlsx_import.apply_history") }).click();
    await expect(page.getByText(t("xlsx_import.applied_title"))).toBeVisible();

    // Ссылка «назад» вверху и кнопка итога ведут туда же; жмём кнопку итога.
    await page
      .getByRole("link", { name: t("xlsx_import.open_indexes") })
      .last()
      .click();
    const loaded = page.getByText("kvi-samarkand-past.xlsx");
    await expect(loaded.first()).toBeVisible();
    await page
      .getByRole("button", { name: new RegExp(`kvi-samarkand-past\\.xlsx`) })
      .first()
      .click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: t("indexes.history_delete") })
      .click();
    await expect(page.getByText(t("indexes.history_deleted"))).toBeVisible();
    await expect(loaded).toHaveCount(0);
  });

  test("сеть ведёт к своему конкуренту; «Как считается» и подсказка объясняют PI", async ({
    page,
  }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await page.goto("/indexes");
    await page.getByRole("button", { name: t("hints.how_title") }).click();
    await expect(page.getByText(t("hints.how_volume"))).toBeVisible();

    await page
      .getByRole("button", { name: t("hints.open", { term: t("hints.draft_title") }) })
      .click();
    await expect(page.getByRole("dialog").getByText(t("hints.draft_text"))).toBeVisible();
    await page.keyboard.press("Escape");

    const chain = page.getByRole("link", { name: "Сеть А", exact: true }).first();
    await chain.click();
    await expect(page).toHaveURL(/\/settings\/competitors\?/);
    await expect(page.getByRole("button", { name: /^Сеть А/, expanded: true })).toBeVisible();
  });
});
