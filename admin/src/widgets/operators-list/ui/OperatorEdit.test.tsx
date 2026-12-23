import { screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { SettingsRolesPage } from "@/pages/settings-roles";
import { currentTestAdminApi } from "@/test/api-double";
import { MOCK_REGIONS } from "@/shared/api/mock/seed";
import { i18n } from "@/shared/i18n";
import { AZIZ_ID, renderOperatorProfile, renderOperators } from "@/test/operators";
import { renderSettingsScreen } from "@/test/settings";
import { signIn } from "@/test/sign-in";

const [TASHKENT, SAMARKAND, FERGANA] = MOCK_REGIONS;
if (!TASHKENT || !SAMARKAND || !FERGANA) throw new Error("В моке нужно три региона");

const t = i18n.t.bind(i18n);

async function pickRegion(user: UserEvent, dialog: HTMLElement, name: string) {
  await user.click(await within(dialog).findByRole("combobox"));
  await user.click(await screen.findByRole("option", { name }));
  await user.keyboard("{Escape}");
}

describe("Изменение оператора", () => {
  it("из меню строки: новое имя и второй регион", async () => {
    await signIn("r.saidov");
    renderOperators();
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: `${t("operators.actions")}: Азиз Каримов` }),
    );
    await user.click(await screen.findByRole("menuitem", { name: t("operators.action_edit") }));
    const dialog = await screen.findByRole("dialog");
    const name = await within(dialog).findByLabelText(t("operators.full_name"));
    expect(name).toHaveValue("Азиз Каримов");
    await user.clear(name);
    await user.type(name, "Азиз Исправленный");
    await pickRegion(user, dialog, SAMARKAND.name_ru);
    await user.click(within(dialog).getByRole("button", { name: t("actions.save") }));

    expect(await screen.findByText("Азиз Исправленный")).toBeInTheDocument();
    expect(
      await screen.findByText(`${TASHKENT.name_ru}, ${SAMARKAND.name_ru}`),
    ).toBeInTheDocument();
  });

  it("менеджер: чужой регион только показан и сохраняется, «Все регионы» нет", async () => {
    await signIn("r.saidov");
    await currentTestAdminApi().updateOperator(AZIZ_ID, {
      region_ids: [TASHKENT.id, FERGANA.id],
    });
    await signIn("d.yusupova");
    renderOperatorProfile();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: t("operators.action_edit") }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText(new RegExp(FERGANA.name_ru))).toBeInTheDocument();
    expect(within(dialog).queryByRole("checkbox")).not.toBeInTheDocument();
    await pickRegion(user, dialog, SAMARKAND.name_ru);
    await user.click(within(dialog).getByRole("button", { name: t("actions.save") }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    const saved = await currentTestAdminApi().getOperator(AZIZ_ID);
    expect(saved.regions.map((region) => region.id).sort()).toEqual(
      [TASHKENT.id, SAMARKAND.id, FERGANA.id].sort(),
    );
  });
});

describe("Операторы в «Настройки → Роли»", () => {
  it("«Добавить сотрудника» → «Оператор»: телефон вместо логина, ссылка, вкладка операторов", async () => {
    await renderSettingsScreen(<SettingsRolesPage />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: t("staff.add") }));
    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("radio", { name: new RegExp(`^${t("roles.operator")}`) }),
    );
    expect(within(dialog).queryByLabelText(t("common.login"))).not.toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(t("operators.full_name")), "Аброр Новый");
    await user.type(within(dialog).getByLabelText(t("operators.phone")), "901112233");
    await user.click(within(dialog).getByRole("button", { name: t("operators.create_submit") }));
    expect(await within(dialog).findByText(t("staff.regions_required"))).toBeInTheDocument();
    await pickRegion(user, dialog, TASHKENT.name_ru);
    await pickRegion(user, dialog, SAMARKAND.name_ru);
    await user.click(within(dialog).getByRole("button", { name: t("operators.create_submit") }));

    const link = await screen.findByRole("dialog", { name: t("operators.link_title") });
    await user.click(within(link).getByRole("button", { name: t("operators.link_done") }));
    expect(await screen.findByText("Аброр Новый")).toBeInTheDocument();
    expect(screen.getByText(t("operators.note"))).toBeInTheDocument();
  });
});
