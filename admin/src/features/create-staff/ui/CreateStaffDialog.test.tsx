import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { adminApi } from "@/shared/api";
import { MOCK_REGIONS } from "@/shared/api/mock/seed";
import { i18n } from "@/shared/i18n";
import { renderWithProviders } from "@/test/render";
import { signIn } from "@/test/sign-in";
import { CreateStaffDialog } from "./CreateStaffDialog";

const VALID_PASSWORD = "Strong-start-2026";
const TASHKENT_NAME = MOCK_REGIONS[0]?.name_ru ?? "";

async function setup() {
  await signIn("r.saidov");
  const onOpenChange = vi.fn();
  const user = userEvent.setup();
  renderWithProviders(<CreateStaffDialog open onOpenChange={onOpenChange} />);
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findByRole("button", { name: TASHKENT_NAME });

  const fill = async (values: { login: string; name: string; email: string; password: string }) => {
    await user.type(within(dialog).getByLabelText(i18n.t("common.login")), values.login);
    await user.type(within(dialog).getByLabelText(i18n.t("staff.full_name")), values.name);
    await user.type(within(dialog).getByLabelText(i18n.t("staff.email")), values.email);
    await user.type(
      within(dialog).getByLabelText(i18n.t("staff.initial_password")),
      values.password,
    );
  };
  const submit = () =>
    user.click(within(dialog).getByRole("button", { name: i18n.t("staff.create_submit") }));
  return { dialog, user, fill, submit, onOpenChange };
}

describe("CreateStaffDialog", () => {
  it("валидирует пустую форму до запроса и просит выбрать регион", async () => {
    const { dialog, submit } = await setup();
    const spy = vi.spyOn(adminApi, "createUser");
    await submit();
    expect(
      await within(dialog).findByText(i18n.t("staff.login_min", { count: 3 })),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(i18n.t("staff.full_name_required"))).toBeInTheDocument();
    expect(within(dialog).getByText(i18n.t("staff.email_required"))).toBeInTheDocument();
    expect(within(dialog).getByText(i18n.t("staff.regions_required"))).toBeInTheDocument();
    expect(within(dialog).getByText(i18n.t("staff.password_required"))).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });

  it("«Все регионы»: отправляет all_regions без списка регионов и прячет отдельные регионы", async () => {
    const { dialog, user, fill, submit } = await setup();
    const spy = vi.spyOn(adminApi, "createUser");
    await fill({
      login: "all.regions",
      name: "Нодира Каримова",
      email: "all.regions@korzinka.uz",
      password: VALID_PASSWORD,
    });
    await user.click(within(dialog).getByRole("button", { name: i18n.t("staff.all_regions") }));
    expect(within(dialog).queryByRole("button", { name: TASHKENT_NAME })).not.toBeInTheDocument();
    expect(within(dialog).getByText(i18n.t("staff.all_regions_hint"))).toBeInTheDocument();
    await submit();
    await waitFor(() =>
      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({ all_regions: true, region_ids: [] }),
      ),
    );
  });

  it("USER_ALREADY_EXISTS: подсвечивает занятый логин", async () => {
    const { dialog, user, fill, submit } = await setup();
    await fill({
      login: "d.yusupova",
      name: "Новый Сотрудник",
      email: "new.person@korzinka.uz",
      password: VALID_PASSWORD,
    });
    await user.click(within(dialog).getByRole("button", { name: TASHKENT_NAME }));
    await submit();
    const message = await within(dialog).findByText(i18n.t("staff.taken_login"));
    expect(message).toBeInTheDocument();
    expect(within(dialog).getByLabelText(i18n.t("common.login"))).toBeInvalid();
  });

  it("USER_ALREADY_EXISTS по почте подсвечивает поле почты", async () => {
    const { dialog, user, fill, submit } = await setup();
    await fill({
      login: "new.person",
      name: "Новый Сотрудник",
      email: "d.yusupova@korzinka.uz",
      password: VALID_PASSWORD,
    });
    await user.click(within(dialog).getByRole("button", { name: TASHKENT_NAME }));
    await submit();
    expect(await within(dialog).findByText(i18n.t("staff.taken_email"))).toBeInTheDocument();
  });

  it("PASSWORD_POLICY_VIOLATION: показывает требования сервера у поля пароля", async () => {
    const { dialog, user, fill, submit } = await setup();
    await fill({
      login: "new.person",
      name: "Новый Сотрудник",
      email: "new.person@korzinka.uz",
      password: "short",
    });
    await user.click(within(dialog).getByRole("button", { name: TASHKENT_NAME }));
    await submit();
    expect(
      await within(dialog).findByText(i18n.t("password_policy.too_short", { min: 12 })),
    ).toBeInTheDocument();
  });

  it("успех: создаёт сотрудника и закрывает окно", async () => {
    const { dialog, user, fill, submit, onOpenChange } = await setup();
    await fill({
      login: "new.person",
      name: "Новый Сотрудник",
      email: "new.person@korzinka.uz",
      password: VALID_PASSWORD,
    });
    await user.click(within(dialog).getByRole("button", { name: TASHKENT_NAME }));
    await submit();
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    const page = await adminApi.listUsers({ q: "new.person" });
    expect(page.items[0]).toMatchObject({ login: "new.person", role: "manager", status: "active" });
  });

  it("403 у не-суперадмина: показывает сообщение сервера плашкой", async () => {
    await signIn("d.yusupova");
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<CreateStaffDialog open onOpenChange={onOpenChange} />);
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(i18n.t("common.login")), "new.person");
    await user.type(within(dialog).getByLabelText(i18n.t("staff.full_name")), "Новый Сотрудник");
    await user.type(within(dialog).getByLabelText(i18n.t("staff.email")), "new.person@korzinka.uz");
    await user.type(
      within(dialog).getByLabelText(i18n.t("staff.initial_password")),
      VALID_PASSWORD,
    );
    await user.click(await within(dialog).findByRole("button", { name: TASHKENT_NAME }));
    await user.click(within(dialog).getByRole("button", { name: i18n.t("staff.create_submit") }));
    expect(await within(dialog).findByText(/Недостаточно прав/)).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});
