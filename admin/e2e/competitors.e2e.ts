import { expect, test, type Page } from "@playwright/test";
import { ROUTES } from "../src/shared/config/routes";
import type { createTranslator } from "./support/i18n";
import { ACCOUNTS, signIn } from "./support/session";

type Translate = ReturnType<typeof createTranslator>;

const NAME = "Baraka";
const FIRST = "Чиланзар";
const SECOND = "Юнусабад";
const REGION = "г. Ташкент";
const CITY = "Ташкент";

const storeBox = (page: Page, t: Translate, number: number) =>
  page.getByRole("group", { name: t("competitors.store_number", { number }) });

/** Выбор из списка: на десктопе выпадающий список, на телефоне шторка. */
async function pick(page: Page, t: Translate, number: number, field: string, option: string) {
  const box = storeBox(page, t, number);
  const name = new RegExp(`^${field}`);
  await box.getByRole("combobox", { name }).or(box.getByRole("button", { name })).click();
  await page.getByRole("option", { name: option, exact: true }).click();
  // Следующий список открываем, когда этот закрылся: иначе на миг видны варианты обоих.
  await expect(page.getByRole("option")).toHaveCount(0);
}

test("новый конкурент с двумя маркетами в городе: второй запасной, «Сделать основным» меняет их", async ({
  page,
}) => {
  const t = await signIn(page, ACCOUNTS.superadmin);
  await page.goto(ROUTES.settingsCompetitors);
  await page.getByRole("button", { name: t("competitors.add") }).click();
  await page.getByLabel(t("competitors.f_name"), { exact: true }).fill(NAME);
  await pick(page, t, 1, t("locations.f_region"), REGION);
  await pick(page, t, 1, t("locations.f_city"), CITY);
  await storeBox(page, t, 1).getByLabel(t("competitors.f_store_name")).fill(FIRST);
  await expect(storeBox(page, t, 1).getByText(t("competitors.outcome_primary"))).toBeVisible();
  await page.getByRole("button", { name: t("competitors.more_store") }).click();
  await pick(page, t, 2, t("locations.f_city"), CITY);
  await storeBox(page, t, 2).getByLabel(t("competitors.f_store_name")).fill(SECOND);
  await expect(storeBox(page, t, 2).getByText(t("competitors.outcome_reserve"))).toBeVisible();
  await page.getByRole("button", { name: t("actions.save") }).click();
  await expect(page.getByRole("dialog", { name: t("competitors.new_title") })).toBeHidden();

  await page.getByRole("button", { name: new RegExp(`^${NAME}`) }).click();
  const row = (name: string) =>
    page.getByRole("listitem").filter({ has: page.getByRole("button", { name, exact: true }) });
  await expect(row(FIRST).getByText(t("competitors.status_primary"))).toBeVisible();
  await expect(row(SECOND).getByText(t("competitors.status_reserve"))).toBeVisible();

  await row(SECOND)
    .getByRole("button", { name: t("competitors.make_primary_label", { name: SECOND }) })
    .click();
  await expect(row(SECOND).getByText(t("competitors.status_primary"))).toBeVisible();
  await expect(row(FIRST).getByText(t("competitors.status_reserve"))).toBeVisible();
});

test("старый адрес «Маркеты и регионы» открывает новые разделы", async ({ page }) => {
  await signIn(page, ACCOUNTS.superadmin);
  await page.goto(ROUTES.settingsLocations);
  await expect(page).toHaveURL(new RegExp(ROUTES.settingsCompetitors));
  await page.goto(`${ROUTES.settingsLocations}?tab=regions`);
  await expect(page).toHaveURL(new RegExp(ROUTES.settingsRegions));
});
