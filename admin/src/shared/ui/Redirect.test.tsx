import { screen } from "@testing-library/react";
import { useEffect } from "react";
import { Outlet, useSearchParams, type RouteObject } from "react-router";
import { describe, expect, it } from "vitest";
import { renderRoutes } from "@/test/render";
import { Redirect } from "./Redirect";

const REGION = "region";

/** Как `RegionProvider`: дописывает регион в адрес в тот же момент, когда раздел переходит на первую страницу. */
function RegionWriter() {
  const [params, setParams] = useSearchParams();
  const missing = !params.has(REGION);
  useEffect(() => {
    if (missing) setParams({ [REGION]: "all" }, { replace: true });
  }, [missing, setParams]);
  return <Outlet />;
}

const routes: RouteObject[] = [
  {
    element: <RegionWriter />,
    children: [
      { path: "/section", element: <Redirect to="/section/first" /> },
      {
        path: "/section/first",
        // Страница грузится отдельным файлом: переход завершается не сразу.
        lazy: async () => {
          await Promise.resolve();
          return { Component: () => <p>first-page</p> };
        },
      },
    ],
  },
];

describe("Redirect", () => {
  it("доводит до первой страницы раздела, даже если переход прервала запись региона в адрес", async () => {
    const { router } = renderRoutes(routes, "/section");
    expect(await screen.findByText("first-page")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/section/first");
    expect(router.state.location.search).toBe("?region=all");
  });

  it("сохраняет параметры адреса", async () => {
    const { router } = renderRoutes(routes, "/section?region=42");
    expect(await screen.findByText("first-page")).toBeInTheDocument();
    expect(router.state.location.search).toBe("?region=42");
  });
});
