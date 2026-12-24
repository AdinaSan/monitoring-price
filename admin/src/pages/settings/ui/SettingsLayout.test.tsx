import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { RequireAuth } from "@/app/router/guards";
import { i18n } from "@/shared/i18n";
import { renderRoutes } from "@/test/render";
import { signIn } from "@/test/sign-in";
import { useMobileViewport } from "@/test/viewport";
import { SettingsIndexPage } from "./SettingsIndexPage";
import { SettingsLayout } from "./SettingsLayout";

const routes = [
  { path: "/login", element: <p>login</p> },
  {
    element: <RequireAuth />,
    children: [
      {
        path: "/settings",
        element: <SettingsLayout />,
        children: [
          { index: true, element: <SettingsIndexPage /> },
          { path: "/settings/baskets", element: <p>baskets-page</p> },
          { path: "/settings/roles", element: <p>roles-page</p> },
        ],
      },
      { path: "/no-access", element: <p>no-access-page</p> },
    ],
  },
];

describe("Настройки: навигация по разделам", () => {
  it("десктоп: слева меню разделов по правам, /settings ведёт на первый раздел", async () => {
    await signIn("r.saidov");
    const { router } = renderRoutes(routes, "/settings");
    expect(await screen.findByText("baskets-page")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/settings/baskets");
    const menu = screen.getByRole("navigation", { name: i18n.t("sections.settings") });
    const links = within(menu).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      i18n.t("sections.settings_baskets"),
      i18n.t("sections.settings_skus"),
      i18n.t("sections.settings_competitors"),
      i18n.t("sections.settings_our_stores"),
      i18n.t("sections.settings_parameters"),
      i18n.t("sections.settings_metrics"),
      i18n.t("sections.settings_bot"),
      i18n.t("sections.settings_roles"),
      i18n.t("sections.settings_regions"),
    ]);
    expect(links[0]).toHaveAttribute("aria-current", "page");
  });

  it("десктоп: переход по меню открывает раздел", async () => {
    await signIn("r.saidov");
    renderRoutes(routes, "/settings/baskets");
    const user = userEvent.setup();
    await user.click(await screen.findByRole("link", { name: i18n.t("sections.settings_roles") }));
    expect(await screen.findByText("roles-page")).toBeInTheDocument();
  });

  it("без прав на разделы настроек /settings ведёт на «Нет прав»", async () => {
    await signIn("d.yusupova");
    renderRoutes(routes, "/settings");
    expect(await screen.findByText("no-access-page")).toBeInTheDocument();
  });

  it("телефон: /settings — список разделов, раздел открывается с кнопкой «Настройки» назад", async () => {
    useMobileViewport();
    await signIn("r.saidov");
    const { router } = renderRoutes(routes, "/settings");
    const list = await screen.findByRole("navigation", { name: i18n.t("sections.settings") });
    expect(within(list).getAllByRole("link")).toHaveLength(9);
    expect(router.state.location.pathname).toBe("/settings");

    const user = userEvent.setup();
    await user.click(within(list).getByRole("link", { name: i18n.t("sections.settings_baskets") }));
    expect(await screen.findByText("baskets-page")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: i18n.t("sections.settings") })).toBeNull();

    await user.click(screen.getByRole("link", { name: i18n.t("sections.settings") }));
    expect(
      await screen.findByRole("navigation", { name: i18n.t("sections.settings") }),
    ).toBeVisible();
  });
});
