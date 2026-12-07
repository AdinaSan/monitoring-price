import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { i18n } from "@/shared/i18n";
import { currentTestAdminApi } from "@/test/api-double";
import { renderOperators } from "@/test/operators";
import { signIn } from "@/test/sign-in";

const AZIZ = "Азиз Каримов";

async function openSheet(user: ReturnType<typeof userEvent.setup>, name: string) {
  await screen.findByText(name);
  await user.click(
    await screen.findByRole("button", { name: `${i18n.t("operators.actions")}: ${name}` }),
  );
  await user.click(await screen.findByRole("menuitem", { name: i18n.t("operators.action_open") }));
  return screen.findByRole("dialog", { name: i18n.t("operators.sheet_title") });
}

describe("Маркеты оператора: постоянные назначения (AD-3.02)", () => {
  it("закрепить маркет региона с «применить к текущим волнам», затем снять", async () => {
    await signIn("r.saidov");
    renderOperators();
    const user = userEvent.setup();
    const put = vi.spyOn(currentTestAdminApi(), "putStoreAssignment");
    const remove = vi.spyOn(currentTestAdminApi(), "deleteStoreAssignment");
    const sheet = await openSheet(user, AZIZ);
    expect(await within(sheet).findByText(i18n.t("operator_markets.empty"))).toBeInTheDocument();

    await user.click(
      await within(sheet).findByRole("combobox", {
        name: new RegExp(i18n.t("operator_markets.add_title")),
      }),
    );
    const [option] = await screen.findAllByRole("option");
    if (!option) throw new Error("в регионе нет маркетов для назначения");
    await user.click(option);
    const confirm = await screen.findByRole("alertdialog");
    expect(within(confirm).getByRole("checkbox")).toBeChecked();
    await user.click(
      within(confirm).getByRole("button", { name: i18n.t("operator_markets.add_confirm") }),
    );
    await waitFor(() => expect(put).toHaveBeenCalledOnce());
    expect(put.mock.calls[0]?.[1]).toMatchObject({ apply_to_active_waves: true });

    const removeButton = await within(sheet).findByRole("button", {
      name: i18n.t("operator_markets.remove"),
    });
    await user.click(removeButton);
    const removeConfirm = await screen.findByRole("alertdialog");
    await user.click(within(removeConfirm).getByRole("checkbox"));
    await user.click(
      within(removeConfirm).getByRole("button", {
        name: i18n.t("operator_markets.remove_confirm"),
      }),
    );
    await waitFor(() => expect(remove).toHaveBeenCalledOnce());
    expect(remove.mock.calls[0]?.[1]).toBe(false);
    expect(await within(sheet).findByText(i18n.t("operator_markets.empty"))).toBeInTheDocument();
  });
});
