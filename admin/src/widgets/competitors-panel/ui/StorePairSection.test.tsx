import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ROUTES } from "@/shared/config/routes";
import { currentTestAdminApi } from "@/test/api-double";
import { openCompetitor } from "@/test/competitors";
import { READ_ONLY_LOGIN, renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { useMobileViewport } from "@/test/viewport";
import { CompetitorsPanel } from "./CompetitorsPanel";

const BAZAAR = "Базар Чорсу";

async function openPairSelect(user: ReturnType<typeof userEvent.setup>) {
  await openCompetitor(user, BAZAAR);
  await user.click(await screen.findByRole("button", { name: BAZAAR }));
  const dialog = await screen.findByRole("dialog");
  const trigger = await within(dialog).findByRole("button", {
    name: new RegExp(t("locations.pair_title")),
  });
  await user.click(trigger);
  return dialog;
}

describe("Маркеты: пара «наш магазин — маркет»", () => {
  it("выбор нашего магазина ограничен регионом маркета: запрос с region_id, чужих магазинов нет в списке", async () => {
    useMobileViewport();
    const spy = vi.spyOn(currentTestAdminApi(), "listOurStores");
    await renderSettingsScreen(<CompetitorsPanel />);
    const user = userEvent.setup();
    await openPairSelect(user);
    const tashkent = (await currentTestAdminApi().listRegionsAdmin("active")).find(
      (r) => r.code === "UZ-TK",
    );
    await waitFor(() =>
      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({ region_id: tashkent?.id, status: "active" }),
      ),
    );
    expect(await screen.findByRole("option", { name: /K097/ })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /K112/ })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /K201/ })).toBeNull();
    expect(screen.queryByRole("option", { name: /K305/ })).toBeNull();
  });

  it("смена пары сохраняется в API; сервер отклоняет магазин другого региона (STORE_PAIR_REGION_MISMATCH)", async () => {
    useMobileViewport();
    const api = currentTestAdminApi();
    const pair = vi.spyOn(api, "pairStore");
    await renderSettingsScreen(<CompetitorsPanel />);
    const user = userEvent.setup();
    await openPairSelect(user);
    await user.click(await screen.findByRole("option", { name: /K112/ }));
    await user.click(
      await screen.findByRole("button", { name: t("locations.pair_save"), hidden: true }),
    );
    await waitFor(() => expect(pair).toHaveBeenCalledTimes(1));
    expect(pair.mock.calls[0]?.[1]).toBe((await api.listOurStores({ q: "K112" })).items[0]?.id);
    // прямой вызов с магазином другого региона отклоняется сервером
    const samarkand = (await api.listOurStores({ q: "K201" })).items[0];
    const store = (await api.listStores({ q: BAZAAR })).items[0];
    await expect(api.pairStore(store?.id ?? "", samarkand?.id ?? "")).rejects.toMatchObject({
      code: "STORE_PAIR_REGION_MISMATCH",
    });
  });

  it("только просмотр: нет кнопки «Добавить» и меню, в карточке пара недоступна для изменения", async () => {
    await renderSettingsScreen(<CompetitorsPanel />, READ_ONLY_LOGIN);
    const user = userEvent.setup();
    await openCompetitor(user, BAZAAR);
    expect(screen.queryByRole("button", { name: t("competitors.add") })).toBeNull();
    expect(
      screen.queryByRole("button", { name: new RegExp(t("settings_common.actions")) }),
    ).toBeNull();
    await user.click(screen.getByRole("button", { name: BAZAAR }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).queryByRole("button", { name: t("locations.pair_save") })).toBeNull();
  });

  it("в регионе нет нашего магазина — сначала добавить его, со ссылкой", async () => {
    useMobileViewport();
    const api = currentTestAdminApi();
    const user = userEvent.setup();
    await renderSettingsScreen(<CompetitorsPanel />);
    const page = await api.listOurStores({ page: 1 });
    vi.spyOn(api, "listOurStores").mockResolvedValue({ ...page, items: [] });
    await openCompetitor(user, BAZAAR);
    await user.click(await screen.findByRole("button", { name: BAZAAR }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText(t("locations.no_our_store"))).toBeVisible();
    expect(
      within(dialog).getByRole("link", { name: t("locations.open_our_stores") }),
    ).toHaveAttribute("href", ROUTES.settingsOurStores);
  });
});
