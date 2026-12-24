import { screen, waitFor } from "@testing-library/react";
import { Outlet, useLocation, type RouteObject } from "react-router";
import { describe, expect, it } from "vitest";
import { adminApi } from "@/shared/api";
import { MOCK_ACCOUNTS } from "@/shared/api/mock";
import { i18n } from "@/shared/i18n";
import { NavLinks } from "@/widgets/app-header/ui/NavLinks";
import { renderRoutes } from "@/test/render";
import { RequireAuth } from "./RequireAuth";
import { RequirePermission } from "./RequirePermission";

function Where() {
  const location = useLocation();
  return <p data-testid="where">{location.pathname + location.search}</p>;
}

const routes: RouteObject[] = [
  { path: "/login", element: <Where /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: (
          <>
            <NavLinks layout="bar" />
            <Outlet />
          </>
        ),
        children: [
          { path: "/review", element: <p>review-page</p> },
          {
            element: <RequirePermission permission="settings.manage" />,
            children: [{ path: "/settings/baskets", element: <p>settings-page</p> }],
          },
        ],
      },
    ],
  },
];

function accountPassword(login: string): string {
  return MOCK_ACCOUNTS.find((account) => account.login === login)?.password ?? "";
}

async function signIn(login: string) {
  await adminApi.login({ login, password: accountPassword(login), remember: false });
}

describe("RequireAuth", () => {
  it("без сессии уводит на /login и сохраняет адрес в next", async () => {
    const { router } = renderRoutes(routes, "/review?tab=2");
    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
    expect(router.state.location.search).toBe("?next=%2Freview%3Ftab%3D2");
  });

  it("с сессией пускает на страницу", async () => {
    await signIn("d.yusupova");
    renderRoutes(routes, "/review");
    expect(await screen.findByText("review-page")).toBeInTheDocument();
  });
});

describe("права на разделы", () => {
  it("навигация показывает только доступные разделы", async () => {
    // Утверждающий по матрице прав не видит «Операторов»; менеджер видит.
    await signIn("l.nuriddinova");
    renderRoutes(routes, "/review");
    await screen.findByText("review-page");
    const nav = screen.getByRole("navigation", { name: i18n.t("header.nav") });
    expect(nav).toHaveTextContent(i18n.t("nav.review"));
    expect(nav).not.toHaveTextContent(i18n.t("nav.operators"));
  });

  it("менеджер видит «Операторов» и «Индексы» по матрице прав", async () => {
    await signIn("d.yusupova");
    renderRoutes(routes, "/review");
    await screen.findByText("review-page");
    expect(screen.getByRole("navigation")).toHaveTextContent(i18n.t("nav.operators"));
    expect(screen.getByRole("navigation")).toHaveTextContent(i18n.t("nav.indexes"));
    expect(screen.getByRole("navigation")).not.toHaveTextContent(
      i18n.t("sections.settings_baskets"),
    );
  });

  it("у суперадмина в шапке «Корзины», а «Операторы» — в настройках", async () => {
    await signIn("r.saidov");
    renderRoutes(routes, "/review");
    await screen.findByText("review-page");
    const nav = screen.getByRole("navigation");
    expect(nav).toHaveTextContent(i18n.t("sections.settings_baskets"));
    expect(nav).not.toHaveTextContent(i18n.t("nav.operators"));
  });

  it("закрытый раздел показывает «Нет прав доступа»", async () => {
    await signIn("d.yusupova");
    renderRoutes(routes, "/settings/baskets");
    expect(await screen.findByText(i18n.t("no_access.title"))).toBeInTheDocument();
    expect(screen.queryByText("settings-page")).not.toBeInTheDocument();
  });
});
