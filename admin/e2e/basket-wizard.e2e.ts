import { expect, test, type Page } from "@playwright/test";
import { ROUTES } from "../src/shared/config/routes";
import type { createTranslator } from "./support/i18n";
import { ACCOUNTS, signIn } from "./support/session";

type Translate = ReturnType<typeof createTranslator>;

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const CHAIN = /^Сеть А/;
const BAZAAR = /^Базар Чорсу/;
/** Регион, где отмечена сеть, → код нашего магазина. */
const ANCHORS = [
  [/^г\. Ташкент/, /K097/],
  [/^Самаркандская/, /K201/],
  [/^Ферганская/, /K305/],
] as const;
const OPERATORS = [/^Азиз Каримов/, /^Мадина Хасанова/, /^Бобур Мирзаев/];
const BASKET_URL = /\/settings\/baskets\/(?!new)[^/]+$/;

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const next = (page: Page, t: Translate) => button(page, t("basket_wizard.next")).click();
const heading = (page: Page, name: string) => page.getByRole("heading", { level: 2, name });
const card = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

async function openWizard(page: Page): Promise<Translate> {
  const t = await signIn(page, ACCOUNTS.superadmin);
  await page.goto(ROUTES.settingsBaskets);
  await page.getByRole("link", { name: t("baskets.add") }).click();
  await expect(heading(page, t("basket_wizard.title_what"))).toBeVisible();
  return t;
}

/** Открывает список и выбирает пункт: поле со списком на десктопе, шторка на телефоне. */
async function pickAnchor(page: Page, t: Translate, region: RegExp, store: RegExp) {
  const section = page.getByRole("region", { name: t("basket_wizard.anchors_title") });
  await section
    .getByRole("combobox", { name: region })
    .or(section.getByRole("button", { name: region }))
    .click();
  await page.getByRole("option", { name: store }).click();
  await expect(page.getByRole("option")).toHaveCount(0);
}

/** Первый свободный день месяца из календаря, открытого у поля `label`; начало и окончание — один день. */
async function pickDay(page: Page, label: string) {
  await page.getByRole("button", { name: new RegExp(`^${label}`) }).click();
  await page.getByRole("grid").getByRole("button", { disabled: false }).first().click();
  await expect(page.getByRole("grid")).toHaveCount(0);
}

async function pickDates(page: Page, t: Translate) {
  await pickDay(page, t("baskets.f_start"));
  await pickDay(page, t("baskets.f_end"));
}

test("регулярная корзина KVI: четыре шага, запуск, страница с четырьмя карточками", async ({
  page,
}) => {
  const t = await openWizard(page);
  await button(page, t("sku_sets.name_kvi")).click();
  await expect(page.getByLabel(t("basket_wizard.name_label"))).toHaveValue("KVI");
  await next(page, t);

  await page.getByRole("checkbox", { name: CHAIN }).click();
  await page.getByRole("checkbox", { name: BAZAAR }).first().click();
  for (const [region, store] of ANCHORS) await pickAnchor(page, t, region, store);
  await next(page, t);

  for (const name of OPERATORS) await page.getByRole("checkbox", { name }).click();
  await next(page, t);

  await pickDates(page, t);
  await button(page, t("basket_wizard.launch")).click();
  await expect(page).toHaveURL(BASKET_URL);
  await expect(page.getByRole("heading", { level: 1, name: "KVI" })).toBeVisible();
  await expect(page.getByText(t("basket_wizard.state_launched"), { exact: true })).toBeVisible();
  await expect(card(page, t("basket_wizard.title_what"))).toContainText(/Набор KVI\s·\s\d+\sSKU/);
  await expect(card(page, t("basket_wizard.title_where"))).toContainText(/Сеть А, Базар Чорсу/);
  await expect(card(page, t("basket_wizard.title_where"))).toContainText("K097, K201, K305");
  await expect(card(page, t("basket_wizard.title_who"))).toContainText("Азиз Каримов");
  await expect(card(page, t("basket_wizard.title_when"))).toContainText(
    t("basket_wizard.terms_week"),
  );
});

test("разовая корзина: список из файла, правка вручную, запуск без повтора", async ({ page }) => {
  const t = await openWizard(page);
  await page.getByRole("radio", { name: t("basket_wizard.kind_once") }).click();
  await page.getByLabel(t("basket_wizard.name_label")).fill("Сыры — январь");
  await page.getByRole("radio", { name: t("basket_wizard.mode_file") }).click();
  await page
    .getByTestId("xlsx-input")
    .setInputFiles({ name: "skus.xlsx", mimeType: XLSX, buffer: Buffer.from("xlsx") });
  await expect(page.getByText(t("basket_wizard.file_added", { count: 7 }))).toBeVisible();
  await expect(page.getByText(t("basket_wizard.file_unknown", { count: 1 }))).toBeVisible();
  await page.getByLabel(t("basket_wizard.sku_search_label")).fill("Гречка");
  await page.getByRole("checkbox", { name: /^Гречка ядрица 800 г \(2\)/ }).click();
  await expect(page.getByText(t("basket_wizard.sku_chosen", { count: 8 }))).toBeVisible();
  await next(page, t);

  await page.getByRole("checkbox", { name: BAZAAR }).first().click();
  await next(page, t);
  await page.getByRole("checkbox", { name: OPERATORS[0] }).click();
  await next(page, t);
  await expect(page.getByRole("radio", { name: t("basket_wizard.repeat_week") })).toHaveCount(0);
  await pickDates(page, t);
  await button(page, t("basket_wizard.launch")).click();

  await expect(page).toHaveURL(BASKET_URL);
  await expect(page.getByText(t("basket_wizard.kind_once"), { exact: true })).toBeVisible();
  await expect(card(page, t("basket_wizard.title_what"))).toContainText(/Свой список\s·\s8\sSKU/);
});

test("черновик: сохраняется с одним названием и не запускается, пока не заполнен", async ({
  page,
}) => {
  const t = await openWizard(page);
  await page.getByLabel(t("basket_wizard.name_label")).fill("Черновик Ферганы");
  await button(page, t("basket_wizard.save_draft")).click();
  await expect(page).toHaveURL(BASKET_URL);
  const banner = card(page, t("basket_wizard.state_draft"));
  await expect(banner).toContainText(t("basket_wizard.draft_title"));
  await expect(banner.getByRole("button", { name: t("basket_wizard.launch") })).toBeDisabled();
  await page.getByRole("button", { name: t("baskets.ready_operators") }).click();
  await expect(card(page, t("baskets.operators_title"))).toBeInViewport();
});

test("ошибки не пускают дальше и к запуску; уход без названия спрашивает подтверждение", async ({
  page,
}) => {
  const t = await openWizard(page);
  await next(page, t);
  await expect(page.getByRole("alert")).toHaveText(t("basket_wizard.err_set"));
  await expect(heading(page, t("basket_wizard.title_what"))).toBeVisible();

  const steps = page.getByRole("navigation", { name: t("basket_wizard.steps_label") });
  await steps.getByRole("button", { name: t("basket_wizard.step_when") }).click();
  await expect(button(page, t("basket_wizard.launch"))).toBeDisabled();
  const summary = card(page, t("basket_wizard.summary_title"));
  await expect(summary).toContainText(t("basket_wizard.err_where"));
  await expect(summary).toContainText(t("basket_wizard.not_ready"));

  await steps.getByRole("button", { name: t("basket_wizard.step_what") }).click();
  await page.getByRole("radio", { name: t("basket_wizard.kind_once") }).click();
  await button(page, t("basket_wizard.save_draft")).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: t("basket_wizard.leave_confirm") })
    .click();
  await expect(page).toHaveURL(new RegExp(`${ROUTES.settingsBaskets}(\\?|$)`));
});
