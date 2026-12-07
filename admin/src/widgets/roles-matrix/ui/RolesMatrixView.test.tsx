import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { i18n } from "@/shared/i18n";
import { renderWithProviders } from "@/test/render";
import { signIn } from "@/test/sign-in";
import { PERMISSION_TEXT_KEY } from "../model/permission-keys";
import { RolesMatrixView } from "./RolesMatrixView";

function marks(row: HTMLElement): string[] {
  return within(row)
    .getAllByText(new RegExp(`^(${i18n.t("matrix.yes")}|${i18n.t("matrix.no")})$`))
    .map((element) => element.textContent);
}

function rowOf(permission: keyof typeof PERMISSION_TEXT_KEY): HTMLElement {
  const name = i18n.t(`permission_names.${PERMISSION_TEXT_KEY[permission]}`);
  const row = screen.getByText(name).closest("tr");
  if (!row) throw new Error(`Нет строки ${permission}`);
  return row;
}

describe("RolesMatrixView", () => {
  it("рисует столбцы ролей и строки прав из ответа API (только чтение)", async () => {
    await signIn("r.saidov");
    renderWithProviders(<RolesMatrixView />);
    const table = await screen.findByRole("table");
    for (const role of ["manager", "approver", "super"] as const) {
      expect(
        within(table).getByRole("columnheader", { name: i18n.t(`roles.${role}`) }),
      ).toBeInTheDocument();
    }
    // 12 прав + строка охвата регионов + строка заголовков
    expect(within(table).getAllByRole("row")).toHaveLength(14);
    expect(within(table).queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("права по ролям совпадают с матрицей: менеджер → строки, утверждающий → утверждение, суперадмин → всё", async () => {
    await signIn("r.saidov");
    renderWithProviders(<RolesMatrixView />);
    await screen.findByRole("table");
    // порядок столбцов: менеджер, утверждающий, суперадмин
    const yes = i18n.t("matrix.yes");
    const no = i18n.t("matrix.no");
    expect(marks(rowOf("review.edit"))).toEqual([yes, no, yes]);
    expect(marks(rowOf("review.approve"))).toEqual([no, yes, yes]);
    expect(marks(rowOf("users.manage"))).toEqual([no, no, yes]);
    expect(marks(rowOf("settings.manage"))).toEqual([no, no, yes]);
    expect(marks(rowOf("dashboard.view"))).toEqual([yes, yes, yes]);
  });

  it("показывает охват регионов: у суперадмина все, у остальных свои", async () => {
    await signIn("r.saidov");
    renderWithProviders(<RolesMatrixView />);
    const table = await screen.findByRole("table");
    const scope = within(table).getByText(i18n.t("matrix.region_scope")).closest("tr");
    expect(scope).not.toBeNull();
    expect(scope).toHaveTextContent(i18n.t("matrix.scope_all"));
    expect(scope).toHaveTextContent(i18n.t("matrix.scope_assigned"));
  });

  it("403 у менеджера: «Нет прав доступа» без повтора", async () => {
    await signIn("d.yusupova");
    renderWithProviders(<RolesMatrixView />);
    expect(await screen.findByText(i18n.t("no_access.title"))).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: i18n.t("session.retry") })).not.toBeInTheDocument();
  });
});
