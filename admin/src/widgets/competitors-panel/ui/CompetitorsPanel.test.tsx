import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { currentTestAdminApi } from "@/test/api-double";
import { openCompetitor } from "@/test/competitors";
import { renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { CompetitorsPanel } from "./CompetitorsPanel";

const CHAIN = "Сеть А";
const PRIMARY = "Сеть А · Самарканд";
const RESERVE = "Сеть А · Каттакурган";

/** Строка маркета целиком: название, место, чем он является. */
async function rowOf(name: string): Promise<HTMLElement> {
  const row = (await screen.findByRole("button", { name })).closest("li");
  if (!row) throw new Error(`row ${name} not found`);
  return row;
}

describe("Конкуренты: группы и подписи маркетов", () => {
  it("маркеты лежат внутри своего конкурента и видны после раскрытия", async () => {
    await renderSettingsScreen(<CompetitorsPanel />);
    const user = userEvent.setup();
    await screen.findByRole("button", { name: new RegExp(`^${CHAIN}`) });
    expect(screen.queryByRole("button", { name: PRIMARY })).toBeNull();
    await openCompetitor(user, CHAIN);
    expect(within(await rowOf(PRIMARY)).getByText(t("competitors.status_primary"))).toBeVisible();
    expect(within(await rowOf(RESERVE)).getByText(t("competitors.status_reserve"))).toBeVisible();
    expect(screen.queryByRole("button", { name: "Сеть Б · Юнусабад" })).toBeNull();
  });

  it("у базара написано, с каким нашим магазином сравниваем", async () => {
    await renderSettingsScreen(<CompetitorsPanel />);
    await openCompetitor(userEvent.setup(), "Сиаб базар");
    const row = await rowOf("Сиаб базар");
    expect(
      within(row).getByText(t("competitors.compare_with", { store: "Korzinka Самарканд Центр" })),
    ).toBeVisible();
  });

  it("«Сделать основным» меняет маркеты местами", async () => {
    await renderSettingsScreen(<CompetitorsPanel />);
    const user = userEvent.setup();
    await openCompetitor(user, CHAIN);
    await user.click(
      screen.getByRole("button", { name: t("competitors.make_primary_label", { name: RESERVE }) }),
    );
    expect(
      await screen.findByRole("button", {
        name: t("competitors.make_primary_label", { name: PRIMARY }),
      }),
    ).toBeVisible();
    expect(within(await rowOf(RESERVE)).getByText(t("competitors.status_primary"))).toBeVisible();
  });

  it("сеть с разными ценами: тег у сети, маркеты «Проверяем отдельно», запасных нет", async () => {
    const api = currentTestAdminApi();
    await renderSettingsScreen(<CompetitorsPanel />);
    const chain = (await api.listChains({ q: CHAIN })).items[0];
    await api.updateChain(chain?.id ?? "", { prices_differ: true });
    const user = userEvent.setup();
    await user.type(await screen.findByRole("searchbox"), CHAIN);
    expect(await screen.findByText(t("competitors.tag_prices_differ"))).toBeVisible();
    expect(await screen.findAllByText(t("competitors.status_separate"))).toHaveLength(4);
    expect(screen.queryByText(t("competitors.make_primary"))).toBeNull();
  });

  it("старые данные: два основных в регионе — предупреждение и выбор у каждого", async () => {
    const api = currentTestAdminApi();
    const list = api.listCompetitors;
    vi.spyOn(api, "listCompetitors").mockImplementation(async (query) => {
      const page = await list(query);
      return {
        ...page,
        items: page.items.map((item) => ({
          ...item,
          stores: item.stores.map((store) => ({
            ...store,
            role: "primary" as const,
            reserve_mode: null,
          })),
          primary_regions: item.primary_regions.map((region) => ({
            ...region,
            stores_count: item.stores.filter((s) => s.region_id === region.region_id).length,
          })),
        })),
      };
    });
    await renderSettingsScreen(<CompetitorsPanel />);
    expect(
      await screen.findByText(t("competitors.conflict", { region: "Самаркандская обл." })),
    ).toBeVisible();
    for (const name of [PRIMARY, RESERVE]) {
      expect(
        screen.getByRole("button", { name: t("competitors.make_primary_label", { name }) }),
      ).toBeVisible();
    }
  });
});

describe("Конкуренты: поиск и фильтры", () => {
  it("поиск по адресу раскрывает конкурента и оставляет подходящий маркет", async () => {
    await renderSettingsScreen(<CompetitorsPanel />);
    const user = userEvent.setup();
    await screen.findByRole("button", { name: /^Сеть Б/ });
    await user.type(screen.getByRole("searchbox"), "Регистан");
    expect(await screen.findByRole("button", { name: PRIMARY })).toBeVisible();
    await waitFor(() => expect(screen.queryByRole("button", { name: /^Сеть Б/ })).toBeNull());
    expect(screen.queryByRole("button", { name: RESERVE })).toBeNull();
  });

  it("ничего не нашлось — предложение сбросить фильтры", async () => {
    await renderSettingsScreen(<CompetitorsPanel />);
    const user = userEvent.setup();
    await user.type(await screen.findByRole("searchbox"), "такого нет");
    await user.click(
      await screen.findByRole("button", { name: t("settings_common.reset_filters") }),
    );
    expect(await screen.findByRole("button", { name: /^Сеть Б/ })).toBeVisible();
  });
});
