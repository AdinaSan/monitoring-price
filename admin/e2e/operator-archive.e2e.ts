import { expect, test } from "@playwright/test";
import { ACCOUNTS, signIn } from "./support/session";

/** Оператор в архиве с этим номером есть в моке (operators-seed). */
const ARCHIVED = { name: "Жасур Эргашев", phone: "901110005" };

test("оператора из архива добавляют снова: форма узнаёт номер и возвращает его", async ({
  page,
}) => {
  const t = await signIn(page, ACCOUNTS.superadmin);
  await page.goto("/operators?region=all");
  await page
    .getByRole("button", { name: t("operators.add") })
    .first()
    .click();
  const form = page.getByRole("dialog");
  await form.getByLabel(t("operators.full_name")).fill(ARCHIVED.name);
  await form.getByLabel(t("operators.phone")).fill(ARCHIVED.phone);
  await form.getByRole("checkbox", { name: new RegExp(t("staff.all_regions")) }).click();
  await form.getByRole("button", { name: t("operators.create_submit") }).click();

  const offer = form.getByText(t("operators.archived_title", { name: ARCHIVED.name }));
  await expect(offer).toBeVisible();
  await form.getByRole("button", { name: t("operators.action_restore") }).click();
  await expect(page.getByRole("dialog", { name: t("operators.link_title") })).toBeVisible();
});
