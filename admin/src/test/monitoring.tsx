import { Outlet } from "react-router";
import type { ReactElement } from "react";
import { RequireAuth } from "@/app/router/guards";
import { RegionProvider } from "@/entities/region";
import { renderRoutes } from "./render";

/** Рисует страницу в закрытой зоне (сессия, регион шапки) по адресу `path`, как в приложении. */
export function renderPage(
  element: ReactElement,
  route: string,
  path = route.split("?")[0] ?? route,
) {
  return renderRoutes(
    [
      { path: "/login", element: <p>login-page</p> },
      {
        element: <RequireAuth />,
        children: [
          {
            element: (
              <RegionProvider>
                <Outlet />
              </RegionProvider>
            ),
            children: [{ path, element }],
          },
        ],
      },
    ],
    route,
  );
}
