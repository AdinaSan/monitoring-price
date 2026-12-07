import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { currentTestAdminApi } from "@/test/api-double";
import { READ_ONLY_LOGIN, renderSettingsScreen } from "@/test/settings";
import { signIn } from "@/test/sign-in";
import { tr as t } from "@/test/translate";
import { useMobileViewport } from "@/test/viewport";
import { moveId } from "../model/reorder";
import { PromoTypesPanel } from "./PromoTypesPanel";

const menuButton = (name: string) =>
  screen.findByRole("button", { name: `${t("settings_common.actions")}: ${name}` });

const orderOf = () =>
  screen.getAllByRole("listitem").map((item) => item.querySelector("p")?.textContent ?? "");

describe("Типы промо: порядок", () => {
  it("moveId переставляет элемент и не выходит за границы", () => {
    expect(moveId(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"]);
    expect(moveId(["a", "b", "c"], 2, 3)).toEqual(["a", "b", "c"]);
  });

  it("кнопка «Ниже» (телефон) отправляет полный новый порядок id и перестраивает список", async () => {
    useMobileViewport();
    const reorder = vi.spyOn(currentTestAdminApi(), "reorderPromoTypes");
    await renderSettingsScreen(<PromoTypesPanel />);
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: `${t("promo_types.move_down")}: 1+1` }),
    );
    await waitFor(() => expect(reorder).toHaveBeenCalledTimes(1));
    expect(reorder.mock.calls[0]?.[0]).toHaveLength(6);
    await waitFor(() => expect(orderOf().slice(0, 2)).toEqual(["2+1", "1+1"]));
  });
});

describe("Типы промо: удаление и защита", () => {
  it("встроенный тип: «Удалить» недоступно, сервер отвечает CATALOG_ITEM_PROTECTED", async () => {
    const api = currentTestAdminApi();
    await renderSettingsScreen(<PromoTypesPanel />);
    const user = userEvent.setup();
    await user.click(await menuButton("1+1"));
    const item = await screen.findByRole("menuitem", { name: t("promo_types.delete") });
    expect(item).toHaveAttribute("aria-disabled", "true");
    const system = (await api.listPromoTypes("active")).find((type) => type.is_system);
    await expect(api.deletePromoType(system?.id ?? "")).rejects.toMatchObject({
      code: "CATALOG_ITEM_PROTECTED",
    });
  });

  it("использованный в заданиях тип уходит в архив (outcome archived) и пропадает из активных", async () => {
    await signIn("r.saidov");
    const api = currentTestAdminApi();
    const remove = vi.spyOn(api, "deletePromoType");
    await renderSettingsScreen(<PromoTypesPanel />);
    const user = userEvent.setup();
    await user.click(await menuButton("Скидка по чеку от суммы"));
    await user.click(await screen.findByRole("menuitem", { name: t("promo_types.delete") }));
    const confirm = await screen.findByRole("alertdialog");
    await user.click(within(confirm).getByRole("button", { name: t("promo_types.delete") }));
    await waitFor(() => expect(remove).toHaveBeenCalledTimes(1));
    await expect(remove.mock.results[0]?.value).resolves.toBe("archived");
    await waitFor(() => expect(screen.queryByText("Скидка по чеку от суммы")).toBeNull());
  });
});

describe("Типы промо: только просмотр", () => {
  it("нет добавления, меню и кнопок порядка; переключатель видимости заблокирован", async () => {
    await renderSettingsScreen(<PromoTypesPanel />, READ_ONLY_LOGIN);
    await screen.findByText("1+1");
    expect(screen.queryByRole("button", { name: t("promo_types.add") })).toBeNull();
    expect(screen.queryByRole("button", { name: new RegExp(t("promo_types.move_up")) })).toBeNull();
    expect(
      screen.queryByRole("button", { name: new RegExp(t("settings_common.actions")) }),
    ).toBeNull();
    expect(screen.getByRole("switch", { name: `${t("promo_types.in_app")}: 1+1` })).toBeDisabled();
  });
});
