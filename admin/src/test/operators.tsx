import { Outlet, type RouteObject } from "react-router";
import { RequireAuth } from "@/app/router/guards";
import { RegionProvider } from "@/entities/region";
import { MOCK_REGIONS } from "@/shared/api/mock/seed";
import { OperatorsList } from "@/widgets/operators-list";
import { OperatorProfilePage } from "@/pages/operator-profile";
import { renderRoutes } from "./render";
import { currentTestAdminApi } from "./api-double";
import { vi } from "vitest";

/** Id регионов сида мока: Ташкент и Самарканд. */
export const TASHKENT_ID = MOCK_REGIONS[0]?.id ?? "";
export const SAMARKAND_ID = MOCK_REGIONS[1]?.id ?? "";

const routes: RouteObject[] = [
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
        children: [
          { path: "/operators", element: <OperatorsList /> },
          { path: "/operators/:id", element: <OperatorProfilePage /> },
        ],
      },
    ],
  },
];

/** Рисует список операторов внутри закрытой зоны (сессия, регион шапки), как на странице `/operators`. */
export function renderOperators(path = "/operators") {
  return renderRoutes(routes, path);
}

/** Id оператора «Азиз Каримов» (сид мока): привязан, регион — Ташкент. */
export const AZIZ_ID = "0194a1b2-7c3d-7e8f-9a0b-000900000100";

/** Рисует профиль оператора внутри закрытой зоны, как на странице `/operators/:id`; `tab` — открытая вкладка. */
export function renderOperatorProfile(id = AZIZ_ID, tab?: "stats" | "access") {
  return renderRoutes(routes, `/operators/${id}${tab ? `?tab=${tab}` : ""}`);
}

/** Шпион за запросами списка операторов текущего тестового адаптера. */
export function spyOnOperatorList() {
  return vi.spyOn(currentTestAdminApi(), "listOperators");
}

/** Сессия без права `operators.manage` (только просмотр): в матрице ролей такой роли нет, поэтому подменяем `/me`. */
export function restrictToViewOnly() {
  const api = currentTestAdminApi();
  const original = api.me.bind(api);
  vi.spyOn(api, "me").mockImplementation(async () => ({
    ...(await original()),
    permissions: ["operators.view"],
  }));
}
