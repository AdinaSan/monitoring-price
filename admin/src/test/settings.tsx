import type { ReactElement } from "react";
import { Outlet } from "react-router";
import { RequireAuth } from "@/app/router/guards";
import { RegionProvider } from "@/entities/region";
import { renderRoutes } from "./render";
import { signIn } from "./sign-in";

/** Суперадмин с правом `settings.manage` и менеджер без него (только просмотр). */
export const SUPER_LOGIN = "r.saidov";
export const READ_ONLY_LOGIN = "d.yusupova";

/** Входит под учётной записью мока и рисует экран настроек внутри закрытой зоны, как на странице `/settings/*`. */
export async function renderSettingsScreen(element: ReactElement, login = SUPER_LOGIN) {
  await signIn(login);
  return renderRoutes(
    [
      {
        element: <RequireAuth />,
        children: [
          {
            element: (
              <RegionProvider>
                <Outlet />
              </RegionProvider>
            ),
            children: [{ path: "/screen", element }],
          },
        ],
      },
    ],
    "/screen",
  );
}
