import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CompetitorsPanel } from "@/widgets/competitors-panel";
import { currentTestAdminApi } from "@/test/api-double";
import { openCompetitor } from "@/test/competitors";
import { READ_ONLY_LOGIN, renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { useMobileViewport } from "@/test/viewport";

const CHAIN = "Сеть А";
const PRIMARY = "Сеть А · Самарканд";
const RESERVE = "Сеть А · Каттакурган";

async function openCard(user: ReturnType<typeof userEvent.setup>, name: string) {
  await openCompetitor(user, CHAIN);
  await user.click(await screen.findByRole("button", { name }));
  return screen.findByRole("dialog");
}

async function storeByName(name: string) {
  const found = (await currentTestAdminApi().listStores({ q: name })).items[0];
  if (!found) throw new Error(`store ${name} not found`);
  return found;
}

describe("Маркеты: роль в сети и регионе", () => {
  it("в карточке запасного виден тег роли с режимом", async () => {
    await renderSettingsScreen(<CompetitorsPanel />);
    const dialog = await openCard(userEvent.setup(), RESERVE);
    expect(
      await within(dialog).findByText(t("locations.role_reserve_missing_only")),
    ).toBeInTheDocument();
  });

  it("основной становится резервным без подтверждения; режим уходит в запрос", async () => {
    useMobileViewport();
    const set = vi.spyOn(currentTestAdminApi(), "setStoreRole");
    await renderSettingsScreen(<CompetitorsPanel />);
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
    await renderSettingsScreen(<CompetitorsPanel />);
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
    await renderSettingsScreen(<CompetitorsPanel />, READ_ONLY_LOGIN);
    const user = userEvent.setup();
    const dialog = await openCard(user, RESERVE);
    expect(await within(dialog).findByText(t("locations.role_title"))).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: t("locations.role_save") })).toBeNull();
  });
});

describe("API мока: роль маркета", () => {
  it("режим у основного отклоняется (422), архивный маркет — LOCATION_ARCHIVED", async () => {
    await renderSettingsScreen(<CompetitorsPanel />);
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
