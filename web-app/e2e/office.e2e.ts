import { expect, test } from "@playwright/test";
import { filterSegment, openCard, openTasks, shelfPriceInput, t, taskCard } from "./support/app";
import { REWORK_TASK_ID, officeCheckedRow, reworkRows } from "./support/mock-data";

const [firstRework] = reworkRows.filter((row) => row.status === "rework");

test.describe("Ответ офиса", () => {
  test("строка на доработке показывает комментарий офиса и причину возврата", async ({ page }) => {
    expect(firstRework?.office_comment).toBeTruthy();
    await openTasks(page);

    // Второй маркет: оператор уже держит другой, поэтому сначала шторка «Освободить и перейти».
    await taskCard(page, REWORK_TASK_ID).click();
    await expect(page.getByText(t("app.take.switch_title"))).toBeVisible();
    await page.getByRole("button", { name: t("app.take.switch_go") }).click();

    await filterSegment(page, t("row_status.rework")).click();
    const rows = page.locator('[data-slot="sku-row"]');
    await expect(rows).toHaveCount(reworkRows.filter((row) => row.status === "rework").length);
    await rows.first().getByRole("link").click();

    const message = page.locator('[data-slot="office-message"]');
    await expect(message).toContainText(t("app.card.office_comment"));
    await expect(message).toContainText(firstRework?.office_comment ?? "");
    await expect(message).toContainText(t("app.card.rework_reason"));
    await expect(page.getByText(t("app.card.rework_hint"))).toBeVisible();
    await expect(shelfPriceInput(page)).toBeEnabled();
  });

  test("строка, принятая офисом, доступна только для чтения", async ({ page }) => {
    await openCard(page, officeCheckedRow);
    await expect(page.getByText(t("app.card.office_locked"))).toBeVisible();
    await expect(shelfPriceInput(page)).toBeDisabled();
    await expect(page.getByRole("radio", { name: t("sku.oos") })).toBeDisabled();
  });
});
