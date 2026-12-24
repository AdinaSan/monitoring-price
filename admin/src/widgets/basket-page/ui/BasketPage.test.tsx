import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ARCHIVED_ID, FIRST_PRICE_ID, KVI_ID } from "@/test/basket-ids";
import { WithBasket } from "@/test/baskets";
import { READ_ONLY_LOGIN, renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { BasketPage } from "./BasketPage";

const screenOf = (id: string) => (
  <WithBasket id={id}>{(basket) => <BasketPage basket={basket} />}</WithBasket>
);

describe("Страница корзины", () => {
  it("суперадмин видит все разделы, правило «со следующей волны» и действия записи", async () => {
    await renderSettingsScreen(screenOf(KVI_ID));
    expect(
      await screen.findByRole("heading", { name: "KVI — ключевые товары" }),
    ).toBeInTheDocument();
    for (const key of [
      "baskets.schedule_title",
      "baskets.operators_title",
      "baskets.competitors_title",
      "baskets.stores_title",
      "baskets.versions_title",
      "baskets.waves_title",
    ] as const) {
      expect(screen.getByRole("region", { name: t(key) })).toBeInTheDocument();
    }
    expect(screen.getAllByText(t("baskets.rule_next_wave")).length).toBeGreaterThan(0);
    expect(screen.queryByRole("region", { name: t("baskets.ready_title") })).toBeNull();
    expect(
      screen.getAllByRole("link", { name: t("baskets.upload_version") }).length,
    ).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: t("baskets.stores_bind") })).toBeInTheDocument();
  });

  it("незаполненная корзина: список того, что осталось, ведёт к разделам; у готовой его нет", async () => {
    await renderSettingsScreen(screenOf(FIRST_PRICE_ID));
    const list = await screen.findByRole("region", { name: t("baskets.ready_title") });
    expect(within(list).getByRole("link", { name: t("baskets.ready_operators") })).toHaveAttribute(
      "href",
      "#basket-operators",
    );
    expect(within(list).getAllByRole("link")).toHaveLength(5);
  });

  it("без settings.manage — только просмотр: нет кнопок записи и загрузки версии", async () => {
    await renderSettingsScreen(screenOf(KVI_ID), READ_ONLY_LOGIN);
    await screen.findByRole("heading", { name: "KVI — ключевые товары" });
    expect(screen.getByText(t("baskets.read_only"))).toBeInTheDocument();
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
