import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MOCK_PASSWORD } from "@/shared/api/mock/seed";
import { currentTestAdminApi } from "@/test/api-double";
import { ARCHIVED_ID, FIRST_PRICE_ID, KVI_ID } from "@/test/basket-ids";
import { WithBasket } from "@/test/baskets";
import { READ_ONLY_LOGIN, renderSettingsScreen, SUPER_LOGIN } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { BasketPage } from "./BasketPage";

const screenOf = (id: string) => (
  <WithBasket id={id}>{(basket) => <BasketPage basket={basket} />}</WithBasket>
);

const DATES = {
  frequency: "week",
  start_date: "2026-12-14",
  end_date: "2026-12-16",
} as const;

type Part = "what" | "where" | "who" | "when";
const titleOf = (part: Part) => t(`basket_wizard.title_${part}`);
const card = (part: Part) => screen.getByRole("region", { name: titleOf(part) });
const partButton = (action: "edit" | "show" | "hide", part: Part) =>
  screen.getByRole("button", { name: `${t(`basket_wizard.${action}`)}: ${titleOf(part)}` });

describe("Страница корзины", () => {
  it("четыре карточки со сводкой; «Изменить» раскрывает редактор своей части", async () => {
    await renderSettingsScreen(screenOf(KVI_ID));
    const user = userEvent.setup();
    expect(
      await screen.findByRole("heading", { name: "KVI — ключевые товары" }),
    ).toBeInTheDocument();
    expect(screen.getByText(t("basket_wizard.state_launched"))).toBeInTheDocument();
    expect(within(card("what")).getByText(/Файл корзины/)).toBeInTheDocument();
    await waitFor(() => expect(card("where")).toHaveTextContent(/маркет.*Сеть А/));
    expect(within(card("who")).getByText(/Азиз Каримов/)).toBeInTheDocument();
    expect(within(card("when")).getByText(/Каждую неделю/)).toBeInTheDocument();
    // Правило «со следующего сбора» — подсказка у названия корзины, а не плашка.
    expect(screen.getByRole("button", { name: t("baskets.rule_title") })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: t("baskets.ready_title") })).toBeNull();
    expect(screen.queryByRole("region", { name: t("baskets.stores_title") })).toBeNull();

    await user.click(partButton("edit", "where"));
    for (const key of ["baskets.competitors_title", "baskets.stores_title"] as const) {
      expect(screen.getByRole("region", { name: t(key) })).toBeInTheDocument();
    }
    await user.click(partButton("edit", "when"));
    expect(screen.getByRole("region", { name: t("baskets.schedule_title") })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: t("baskets.stores_title") })).toBeNull();
    await user.click(partButton("hide", "when"));
    expect(screen.queryByRole("region", { name: t("baskets.schedule_title") })).toBeNull();
  });

  it("незаполненная корзина: список того, что осталось, открывает нужную часть", async () => {
    await renderSettingsScreen(screenOf(FIRST_PRICE_ID));
    const user = userEvent.setup();
    const list = await screen.findByRole("region", { name: t("baskets.ready_title") });
    expect(within(list).getAllByRole("button")).toHaveLength(5);
    await user.click(within(list).getByRole("button", { name: t("baskets.ready_operators") }));
    expect(screen.getByRole("region", { name: t("baskets.operators_title") })).toBeInTheDocument();
    await user.click(within(list).getByRole("button", { name: t("baskets.ready_version") }));
    expect(
      await screen.findByRole("dialog", { name: t("basket_wizard.change_goods") }),
    ).toBeInTheDocument();
  });

  it("черновик: «Запустить» выключена с причиной, заполненный — запускается", async () => {
    await renderSettingsScreen(screenOf(FIRST_PRICE_ID));
    const banner = await screen.findByRole("region", { name: t("basket_wizard.state_draft") });
    expect(within(banner).getByRole("button", { name: t("basket_wizard.launch") })).toBeDisabled();
    expect(within(banner).getByText(/выбрать товары.*задать сроки/)).toBeInTheDocument();
  });

  it("выключенные сроки заполненной корзины — черновик, запуск включает расписание", async () => {
    await currentTestAdminApi().login({
      login: SUPER_LOGIN,
      password: MOCK_PASSWORD,
      remember: false,
    });
    await currentTestAdminApi().putBasketSchedule(KVI_ID, { ...DATES, is_active: false });
    const spy = vi.spyOn(currentTestAdminApi(), "putBasketSchedule");
    await renderSettingsScreen(screenOf(KVI_ID));
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: t("basket_wizard.launch") }));
    await waitFor(() => expect(spy).toHaveBeenCalledWith(KVI_ID, { ...DATES, is_active: true }));
    expect(await screen.findByText(t("basket_wizard.state_launched"))).toBeInTheDocument();
    expect(screen.queryByText(t("basket_wizard.draft_title"))).toBeNull();
  });

  it("без settings.manage — только просмотр: нет кнопок записи и загрузки версии", async () => {
    await renderSettingsScreen(screenOf(KVI_ID), READ_ONLY_LOGIN);
    await screen.findByRole("heading", { name: "KVI — ключевые товары" });
    expect(screen.getByText(t("baskets.read_only"))).toBeInTheDocument();
    await userEvent.click(partButton("show", "where"));
    expect(screen.getByRole("region", { name: t("baskets.stores_title") })).toBeInTheDocument();
    for (const key of [
      "baskets.stores_bind",
      "baskets.competitor_add",
      "baskets.schedule_save",
      "baskets.generate",
    ] as const) {
      expect(screen.queryByRole("button", { name: t(key) })).toBeNull();
    }
    expect(screen.queryByRole("link", { name: t("baskets.upload_version") })).toBeNull();
  });

  it("архивная корзина: баннер, запись выключена", async () => {
    await renderSettingsScreen(screenOf(ARCHIVED_ID));
    expect(await screen.findByText(t("baskets.archived_banner"))).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: t("baskets.schedule_save") })).toBeNull();
    expect(screen.queryByRole("button", { name: t("baskets.generate") })).toBeNull();
  });

  it("версии: список со статусами, состав с поиском и сравнение двух версий", async () => {
    await renderSettingsScreen(screenOf(KVI_ID));
    const user = userEvent.setup();
    const versions = await screen.findByRole("region", { name: t("baskets.versions_title") });
    expect(
      await within(versions).findByText(t("baskets.version_n", { version: 3 })),
    ).toBeInTheDocument();
    expect(within(versions).getByText(t("baskets.version_active"))).toBeInTheDocument();
    await user.click(within(versions).getByRole("button", { name: t("baskets.version_compare") }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText(t("xlsx_import.cmp_items"))).toBeInTheDocument();
    expect(within(dialog).getByText(/22 → 24/)).toBeInTheDocument();
  });
});
