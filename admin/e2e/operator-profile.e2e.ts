import { expect, test } from "@playwright/test";
import { ACCOUNTS, signIn } from "./support/session";

const AZIZ = "Азиз Каримов";

test.describe("Профиль оператора (AD-5.09)", () => {
  test("из списка в профиль: шапка и три вкладки — маркеты, статистика, доступ", async ({
    page,
  }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await page.goto("/operators");
    await page
      .getByRole("link", { name: new RegExp(AZIZ) })
      .first()
      .click();
    await expect(page.getByRole("heading", { level: 1, name: AZIZ })).toBeVisible();
    await expect(page.getByText("+998 90 111 00 01")).toBeVisible();

    await expect(
      page.getByRole("heading", { name: t("operator_profile.markets_title") }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: t("operator_markets.permanent") }),
    ).toBeVisible();
    await expect(page.getByText(t("operator_profile.kpi_visits"))).toBeHidden();

    await page.getByRole("tab", { name: t("operator_profile.tab_stats") }).click();
    await expect(page).toHaveURL(/tab=stats/);
    await expect(page.getByText(t("operator_profile.kpi_visits"))).toBeVisible();
    await page.getByRole("radio", { name: t("operator_profile.period_quarter") }).click();
    await expect(
      page.getByRole("heading", { name: t("operator_profile.chart_checked") }),
    ).toBeVisible();
    await page.getByRole("button", { name: t("operator_profile.calendar_prev") }).click();
    await expect(page.getByText(t("operator_profile.calendar_legend"))).toBeVisible();

    await page.getByRole("tab", { name: t("operator_profile.tab_access") }).click();
    await expect(page.getByText(t("operator_events.activated"))).toBeVisible();
    await page.reload();
    await expect(page.getByText(t("operator_events.activated"))).toBeVisible();

    await page.getByRole("link", { name: t("operator_profile.back") }).click();
    await expect(page).toHaveURL(/\/settings\/roles\?tab=operators/);
  });

  test("список: «Доступ» в «Фильтрах», не подключённому ссылку выдают из строки", async ({
    page,
  }) => {
    const t = await signIn(page, ACCOUNTS.superadmin);
    await page.goto("/operators?region=all");
    await expect(page.getByRole("link", { name: new RegExp(AZIZ) })).toBeVisible();
    await expect(page.getByText(t("operator_access.linked"))).toHaveCount(0);
    await expect(page.getByRole("combobox", { name: t("operators.filter_access") })).toHaveCount(0);

    await page.getByRole("radio", { name: t("operators.tab_awaiting") }).click();
    await expect(page.getByText("Шахзод Рахимов")).toBeVisible();
    await page
      .getByRole("button", { name: t("operators.action_reissue") })
      .first()
      .click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
  });
});
