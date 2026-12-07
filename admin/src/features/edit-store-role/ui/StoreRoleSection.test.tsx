import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { StoresPanel } from "@/widgets/stores-panel/ui/StoresPanel";
import { currentTestAdminApi } from "@/test/api-double";
import { READ_ONLY_LOGIN, renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { useMobileViewport } from "@/test/viewport";

const PRIMARY = "Сеть А · Самарканд";
const RESERVE = "Сеть А · Каттакурган";

async function openCard(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(await screen.findByRole("button", { name }));
  return screen.findByRole("dialog");
}

async function storeByName(name: string) {
  const found = (await currentTestAdminApi().listStores({ q: name })).items[0];
  if (!found) throw new Error(`store ${name} not found`);
  return found;
}

describe("Маркеты: роль в сети и регионе", () => {
  it("в списке у маркетов виден тег роли: основной и резервный с режимом", async () => {
    await renderSettingsScreen(<StoresPanel />);
    await screen.findByRole("button", { name: RESERVE });
    expect(screen.getAllByText(t("locations.role_primary")).length).toBeGreaterThan(0);
    expect(screen.getAllByText(t("locations.role_reserve_missing_only"))).toHaveLength(1);
  });

  it("основной становится резервным без подтверждения; режим уходит в запрос", async () => {
    useMobileViewport();
    const set = vi.spyOn(currentTestAdminApi(), "setStoreRole");
    await renderSettingsScreen(<StoresPanel />);
    const user = userEvent.setup();
    const dialog = await openCard(user, RESERVE);
    await user.click(
      await within(dialog).findByRole("button", {
        name: new RegExp(`^${t("locations.f_reserve_mode")}`),
      }),
    );
    await user.click(await screen.findByRole("radio", { name: t("locations.mode_full") }));
    await user.click(
      await screen.findByRole("button", { name: t("locations.role_save"), hidden: true }),
    );
    await waitFor(() => expect(set).toHaveBeenCalledTimes(1));
    expect(set.mock.calls[0]?.[1]).toEqual({ role: "reserve", reserve_mode: "full" });
    expect((await storeByName(RESERVE)).reserve_mode).toBe("full");
  });

  it("новый основной вытесняет прежнего: подтверждение называет прежний маркет, после него тот становится резервным", async () => {
    useMobileViewport();
    const api = currentTestAdminApi();
    const set = vi.spyOn(api, "setStoreRole");
    await renderSettingsScreen(<StoresPanel />);
    const user = userEvent.setup();
    const dialog = await openCard(user, RESERVE);
    await user.click(
      await within(dialog).findByRole("button", { name: new RegExp(`^${t("locations.f_role")}`) }),
    );
    await user.click(
      await screen.findByRole("radio", { name: t("locations.role_option_primary") }),
    );
    await user.click(
      await screen.findByRole("button", { name: t("locations.role_save"), hidden: true }),
    );
    expect(
      await screen.findByText(t("locations.role_confirm_text", { previous: PRIMARY })),
    ).toBeInTheDocument();
    expect(set).not.toHaveBeenCalled();
    await user.click(
      await screen.findByRole("button", { name: t("locations.role_confirm_action"), hidden: true }),
    );
    await waitFor(() => expect(set).toHaveBeenCalledTimes(1));
    expect(set.mock.calls[0]?.[1]).toEqual({ role: "primary" });
    expect(await storeByName(RESERVE)).toMatchObject({ role: "primary", reserve_mode: null });
    expect(await storeByName(PRIMARY)).toMatchObject({
      role: "reserve",
      reserve_mode: "missing_only",
    });
  });

  it("только просмотр: роль видна, кнопки сохранения нет", async () => {
    await renderSettingsScreen(<StoresPanel />, READ_ONLY_LOGIN);
    const user = userEvent.setup();
    const dialog = await openCard(user, RESERVE);
    expect(await within(dialog).findByText(t("locations.role_title"))).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: t("locations.role_save") })).toBeNull();
  });
});

describe("API мока: роль маркета", () => {
  it("режим у основного отклоняется (422), архивный маркет — LOCATION_ARCHIVED", async () => {
    await renderSettingsScreen(<StoresPanel />);
    const api = currentTestAdminApi();
    const store = await storeByName(PRIMARY);
    await expect(
      api.setStoreRole(store.id, { role: "primary", reserve_mode: "full" }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
    await api.archiveStore(store.id);
    await expect(api.setStoreRole(store.id, { role: "reserve" })).rejects.toMatchObject({
      code: "LOCATION_ARCHIVED",
    });
  });
});
