import { screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { currentTestAdminApi } from "@/test/api-double";
import { renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { CompetitorFormDialog } from "./CompetitorFormDialog";

const CITY = "Ташкент";
const REGION = "г. Ташкент";

const storeBox = (number: number) =>
  screen.getByRole("group", { name: t("competitors.store_number", { number }) });

/** Выбор в `ResponsiveSelect` по подписи поля. */
async function pick(user: UserEvent, box: HTMLElement, field: string, option: RegExp | string) {
  await user.click(within(box).getByRole("combobox", { name: new RegExp(`^${field}`) }));
  await user.click(await screen.findByRole("option", { name: option }));
}

async function fillStore(user: UserEvent, number: number, name: string) {
  await pick(user, storeBox(number), t("locations.f_region"), REGION);
  await pick(user, storeBox(number), t("locations.f_city"), CITY);
  await user.type(within(storeBox(number)).getByLabelText(t("competitors.f_store_name")), name);
}

const save = (user: UserEvent) =>
  user.click(screen.getByRole("button", { name: t("actions.save") }));

async function openNew() {
  const onClose = vi.fn();
  await renderSettingsScreen(<CompetitorFormDialog competitor={null} onClose={onClose} />);
  await screen.findByRole("dialog");
  return { user: userEvent.setup(), onClose };
}

describe("Новый конкурент", () => {
  it("два маркета в одном регионе: подсказки «Основной» и «Запасной», один запрос на всё", async () => {
    const { user, onClose } = await openNew();
    const create = vi.spyOn(currentTestAdminApi(), "createCompetitor");
    await user.type(screen.getByLabelText(t("competitors.f_name")), "Baraka");
    await fillStore(user, 1, "Чиланзар");
    expect(within(storeBox(1)).getByText(t("competitors.outcome_primary"))).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: t("competitors.more_store") }));
    await pick(user, storeBox(2), t("locations.f_city"), CITY);
    await user.type(within(storeBox(2)).getByLabelText(t("competitors.f_store_name")), "Юнусабад");
    expect(within(storeBox(2)).getByText(t("competitors.outcome_reserve"))).toBeInTheDocument();
    await save(user);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0]?.[0]).toMatchObject({
      name: "Baraka",
      kind: "chain",
      prices_differ: false,
      stores: [{ name: "Чиланзар" }, { name: "Юнусабад" }],
    });
  });

  it("«разные цены» — каждый маркет проверяется отдельно", async () => {
    const { user } = await openNew();
    await pick(user, storeBox(1), t("locations.f_region"), REGION);
    await user.click(screen.getByRole("checkbox", { name: t("competitors.f_prices_differ") }));
    expect(within(storeBox(1)).getByText(t("competitors.outcome_separate"))).toBeInTheDocument();
  });

  it("пустая форма: ошибки у полей, запрос не уходит", async () => {
    const { user } = await openNew();
    const create = vi.spyOn(currentTestAdminApi(), "createCompetitor");
    await save(user);
    expect(await screen.findAllByText(t("competitors.err_name"))).toHaveLength(2);
    // подсказка в поле и ошибка под ним
    expect(screen.getAllByText(t("competitors.err_city"))).toHaveLength(2);
    expect(create).not.toHaveBeenCalled();
  });

  it("занятое название: ошибка у поля, окно остаётся, ничего не создано", async () => {
    const { user, onClose } = await openNew();
    await user.type(screen.getByLabelText(t("competitors.f_name")), "Сеть Б");
    await fillStore(user, 1, "Новый");
    await save(user);
    expect(await screen.findByText(t("competitors.err_name_taken"))).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect((await currentTestAdminApi().listStores({ q: "Новый" })).items).toHaveLength(0);
  });

  it("базар: нужен наш магазин того же региона, галочки «разные цены» нет", async () => {
    const { user, onClose } = await openNew();
    const create = vi.spyOn(currentTestAdminApi(), "createCompetitor");
    await user.click(screen.getByRole("radio", { name: t("locations.kind_bazaar") }));
    expect(screen.queryByRole("checkbox")).toBeNull();
    await user.type(screen.getByLabelText(t("competitors.f_name")), "Алайский базар");
    await fillStore(user, 1, "Алайский");
    await save(user);
    await waitFor(() =>
      expect(screen.getAllByText(t("competitors.err_our_store"))).toHaveLength(2),
    );
    await user.click(
      within(storeBox(1)).getByRole("combobox", {
        name: new RegExp(`^${t("competitors.f_our_store")}`),
      }),
    );
    expect(await screen.findByRole("option", { name: /K097/ })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /K201/ })).toBeNull();
    await user.click(screen.getByRole("option", { name: /K112/ }));
    await save(user);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const ours = (await currentTestAdminApi().listOurStores({ q: "K112" })).items[0];
    expect(create.mock.calls[0]?.[0].stores[0]?.our_store_id).toBe(ours?.id);
  });
});

describe("Новый маркет существующего конкурента", () => {
  it("основной в регионе уже есть — маркет станет запасным; полей конкурента нет", async () => {
    const onClose = vi.fn();
    const api = currentTestAdminApi();
    await api.login({ login: "r.saidov", password: "Korzinka-2026", remember: false });
    const competitor = (await api.listCompetitors({ q: "Сеть А" })).items[0] ?? null;
    await renderSettingsScreen(<CompetitorFormDialog competitor={competitor} onClose={onClose} />);
    await screen.findByRole("dialog");
    const user = userEvent.setup();
    expect(screen.queryByLabelText(t("competitors.f_name"))).toBeNull();
    await fillStore(user, 1, "Сеть А · Сергели");
    expect(within(storeBox(1)).getByText(t("competitors.outcome_reserve"))).toBeInTheDocument();
    await save(user);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const created = (await api.listStores({ q: "Сеть А · Сергели" })).items[0];
    expect(created).toMatchObject({ role: "reserve", reserve_mode: "missing_only" });
  });
});
