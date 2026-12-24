import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ROUTES } from "@/shared/config/routes";
import { currentTestAdminApi } from "@/test/api-double";
import { READ_ONLY_LOGIN, renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { useMobileViewport } from "@/test/viewport";
import { BasketsList } from "./BasketsList";

describe("Список корзин", () => {
  it("строки: частота и день, версия и SKU, конкуренты; архивных нет, фильтр архива уходит в запрос", async () => {
    const spy = vi.spyOn(currentTestAdminApi(), "listBaskets");
    await renderSettingsScreen(<BasketsList />);
    expect(await screen.findByText("KVI — ключевые товары")).toBeInTheDocument();
    expect(screen.getByText(/Каждую неделю/)).toBeInTheDocument();
    expect(screen.getByText("v3 · 24 SKU")).toBeInTheDocument();
    expect(screen.queryByText("Старая корзина (архив)")).toBeNull();
    expect(spy).toHaveBeenLastCalledWith(expect.objectContaining({ archive: "active" }));
  });

  it("телефон: карточки-ссылки на страницу корзины", async () => {
    useMobileViewport();
    await renderSettingsScreen(<BasketsList />);
    const link = await screen.findByRole("link", { name: /KVI — ключевые товары/ });
    expect(link.getAttribute("href")).toMatch(/\/settings\/baskets\//);
  });

  it("тип, состояние и источник состава; «Создать корзину» ведёт в мастер", async () => {
    await renderSettingsScreen(<BasketsList />);
    const draft = await screen.findByRole("row", { name: /First Price/ });
    expect(within(draft).getByText(t("basket_wizard.kind_regular"))).toBeInTheDocument();
    expect(within(draft).getByText(t("basket_wizard.state_draft"))).toBeInTheDocument();
    expect(within(draft).getByText(t("basket_wizard.source_none"))).toBeInTheDocument();
    const launched = screen.getByRole("row", { name: /KVI — ключевые/ });
    expect(within(launched).getByText(t("basket_wizard.state_launched"))).toBeInTheDocument();
    expect(within(launched).getByText(t("basket_wizard.source_file"))).toBeInTheDocument();
    expect(screen.getByRole("link", { name: t("baskets.add") })).toHaveAttribute(
      "href",
      ROUTES.settingsBasketNew,
    );
  });

  it("только просмотр: нет кнопки создания", async () => {
    await renderSettingsScreen(<BasketsList />, READ_ONLY_LOGIN);
    await screen.findByText("KVI — ключевые товары");
    expect(screen.queryByRole("link", { name: t("baskets.add") })).toBeNull();
  });
});
