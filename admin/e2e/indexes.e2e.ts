import { expect, test } from "@playwright/test";
import { pick } from "./support/pick";
import { setScenario } from "./support/scenario";
import { ACCOUNTS, signIn } from "./support/session";

/** Корзина и регион мока для загрузки прошлой волны. */
const KVI_NAME = "KVI — ключевые товары";
const SAMARKAND = "Самаркандская обл.";
/** Строк «сеть × регион» у KVI недели 49 в моке: 5 сетей × (2 региона + все регионы). */
const KVI_SNAPSHOTS = 15;
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

test.describe("Индексы (AD-11.01–11.03)", () => {
  test("PI по конкурентам и корзинам, черновик, отчёты, медиана и пересчёт", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await page.goto("/indexes");
    await expect(
      page.getByRole("heading", { name: t("indexes.by_chain_title", { number: 49 }) }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: t("indexes.show_draft") })).toBeVisible();
    await expect(page.getByText(t("indexes.tag_imported")).first()).toBeVisible();

    await page.getByRole("button", { name: t("indexes.show_draft") }).click();
    await expect(page).toHaveURL(/draft=1/);
    await expect(page.getByText(t("indexes.tag_draft")).first()).toBeVisible();
    await expect(page.getByRole("button", { name: t("indexes.show_draft") })).toHaveCount(0);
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
    await page.getByRole("button", { name: t("indexes.more_actions") }).click();
    await page
      .getByRole("menuitem", { name: t("indexes.recalc") })
      .or(page.getByRole("dialog").getByRole("button", { name: t("indexes.recalc") }))
      .click();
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
    await page.goto("/indexes");
    await expect(page.getByRole("tab", { name: t("indexes.tab_competitors") })).toBeVisible();
    await expect(page.getByRole("button", { name: t("indexes.more_actions") })).toHaveCount(0);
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

    await page.getByRole("button", { name: t("hints.pi_title"), exact: true }).click();
    await expect(page.getByRole("dialog").getByText(t("indexes.by_chain_legend"))).toBeVisible();
    await page.keyboard.press("Escape");

    const chain = page.getByRole("link", { name: "Сеть А", exact: true }).first();
    await chain.click();
    await expect(page).toHaveURL(/\/settings\/competitors\?/);
    await expect(page.getByRole("button", { name: /^Сеть А/, expanded: true })).toBeVisible();
  });

  test("«Фильтры»: черновик виден меткой и снимается; список товаров раскрывается целиком", async ({
    page,
    isMobile,
  }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await page.goto("/indexes");
    await page.getByRole("button", { name: t("filters.open"), exact: true }).click();
    await page.getByRole("checkbox", { name: t("indexes.only_draft") }).click();
    if (isMobile) await page.getByRole("button", { name: t("filters.done"), exact: true }).click();
    await expect(page).toHaveURL(/draft=1/);
    await page
      .getByRole("button", { name: t("filters.remove", { name: t("indexes.only_draft") }) })
      .click();
    await expect(page).not.toHaveURL(/draft=1/);

    await page.getByRole("button", { name: t("indexes.top_show_all", { n: 15 }) }).click();
    await expect(page.getByRole("button", { name: t("indexes.top_show_less") })).toBeVisible();
  });

  test("менеджеру в подсказке о вкладе — только инструкция, без настроек", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.manager);
    await page.goto("/indexes?draft=1");
    await page.getByRole("button", { name: t("hints.influence_title"), exact: true }).click();
    const dialog = page.getByRole("dialog", { name: t("hints.influence_title") });
    await dialog.getByRole("link", { name: t("hints.influence_help_link") }).click();
    await expect(page).toHaveURL(/\/help\/indexes(\?|$)/);
  });

  test("вклад в PI: подсказка у заголовка открывается с клавиатуры, на телефоне — шторкой", async ({
    page,
    isMobile,
  }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await page.goto("/indexes?draft=1");
    const hint = page.getByRole("button", { name: t("hints.influence_title"), exact: true });
    await expect(hint).toBeVisible();
    if (isMobile) await hint.click();
    else await hint.press("Enter");
    const dialog = page.getByRole("dialog", { name: t("hints.influence_title") });
    await expect(dialog.getByText(t("hints.influence_formula"))).toBeVisible();
    await expect(
      dialog.getByRole("link", { name: t("hints.influence_formula_link") }),
    ).toHaveAttribute("href", "/settings/metrics");
    await expect(
      dialog.getByRole("link", { name: t("hints.influence_help_link") }),
    ).toHaveAttribute("href", "/help/indexes");
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  });

  test("ничего не утверждено: тренд и вклад объясняют, что ждут «Проверку»", async ({ page }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await setScenario(page, "first");
    await page.goto("/indexes");
    await expect(page.getByText(t("indexes.awaiting_trend"))).toBeVisible();
    await expect(page.getByText(t("indexes.awaiting_top"))).toBeVisible();
    await page
      .getByRole("link", { name: t("indexes.awaiting_action") })
      .first()
      .click();
    await expect(page).toHaveURL(/\/review\?wave=/);

    // Черновик считается сразу: за один сбор — числа, графика ещё нет.
    await page.goto("/indexes?draft=1");
    await expect(page.getByText(t("charts.single_point"))).toBeVisible();
  });
});
