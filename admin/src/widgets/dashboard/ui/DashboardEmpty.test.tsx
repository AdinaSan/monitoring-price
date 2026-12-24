import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Basket } from "@/shared/api";
import { basketPath, ROUTES } from "@/shared/config/routes";
import { currentTestAdminApi } from "@/test/api-double";
import { KVI_ID } from "@/test/basket-ids";
import { renderPage } from "@/test/monitoring";
import { signIn } from "@/test/sign-in";
import { tr as t } from "@/test/translate";
import { DashboardEmpty } from "./DashboardEmpty";

/** Показывает пустой дашборд с корзинами мока, изменёнными `change`. */
async function show(login: string, change: (baskets: Basket[]) => Basket[]) {
  await signIn("r.saidov");
  const page = await currentTestAdminApi().listBaskets({ page: 1, page_size: 100 });
  await signIn(login);
  const items = change(page.items);
  vi.spyOn(currentTestAdminApi(), "listBaskets").mockResolvedValue({ ...page, items });
  renderPage(<DashboardEmpty />, "/");
  return items;
}

describe("Пустой дашборд называет недостающий шаг настройки", () => {
  it("корзин нет — предлагает создать", async () => {
    await show("r.saidov", () => []);
    expect(await screen.findByText(t("dashboard_screen.setup_baskets"))).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: t("dashboard_screen.setup_open_baskets") }),
    ).toHaveAttribute("href", ROUTES.settingsBaskets);
  });

  it("в корзине не выбраны конкуренты — ссылка на эту корзину", async () => {
    const [basket] = await show("r.saidov", (items) =>
      items.filter((item) => item.id === KVI_ID).map((item) => ({ ...item, competitors_count: 0 })),
    );
    expect(
      await screen.findByText(
        t("dashboard_screen.setup_competitors", { basket: basket?.name ?? "" }),
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: t("dashboard_screen.setup_open_basket") }),
    ).toHaveAttribute("href", basketPath(basket?.id ?? ""));
  });

  it("без права на настройки — кого попросить, без ссылки", async () => {
    await show("m.tursunova", () => []);
    expect(
      await screen.findByText(new RegExp(t("dashboard_screen.setup_ask"))),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
