import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { Outlet, useLocation, type RouteObject } from "react-router";
import { RequireAuth } from "@/app/router/guards";
import { MOCK_REGIONS } from "@/shared/api/mock/seed";
import { REGION_STORAGE_KEY } from "@/shared/config/region";
import { renderRoutes } from "@/test/render";
import { signIn } from "@/test/sign-in";
import { useRegion } from "../model/region-context";
import { RegionProvider } from "./RegionProvider";

const [TASHKENT, SAMARKAND] = MOCK_REGIONS;
const TASHKENT_ID = TASHKENT?.id ?? "";
const SAMARKAND_ID = SAMARKAND?.id ?? "";

function Probe() {
  const region = useRegion();
  const location = useLocation();
  return (
    <>
      <p data-testid="selected">{region.selected}</p>
      <p data-testid="filter">{region.regionId ?? "none"}</p>
      <p data-testid="single">{String(region.isSingle)}</p>
      <p data-testid="search">{location.search}</p>
      {region.options.map((option) => (
        <button key={option.value} onClick={() => region.setRegion(option.value)}>
          {`pick-${option.value}`}
        </button>
      ))}
    </>
  );
}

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
          { path: "/data", element: <Probe /> },
          { path: "/other", element: <Probe /> },
        ],
      },
    ],
  },
];

beforeEach(() => localStorage.removeItem(REGION_STORAGE_KEY));

describe("RegionProvider", () => {
  it("суперадмин по умолчанию видит «Все регионы» и фильтра по региону нет", async () => {
    await signIn("r.saidov");
    renderRoutes(routes, "/data");
    expect(await screen.findByTestId("selected")).toHaveTextContent("all");
    expect(screen.getByTestId("filter")).toHaveTextContent("none");
    await waitFor(() => expect(screen.getByTestId("search")).toHaveTextContent("?region=all"));
  });

  it("выбор региона попадает в контекст, адрес и localStorage", async () => {
    await signIn("r.saidov");
    renderRoutes(routes, "/data");
    await userEvent.click(await screen.findByRole("button", { name: `pick-${SAMARKAND_ID}` }));
    expect(screen.getByTestId("filter")).toHaveTextContent(SAMARKAND_ID);
    expect(screen.getByTestId("search")).toHaveTextContent(`?region=${SAMARKAND_ID}`);
    expect(localStorage.getItem(REGION_STORAGE_KEY)).toBe(SAMARKAND_ID);
  });

  it("регион из адреса важнее сохранённого", async () => {
    await signIn("d.yusupova");
    localStorage.setItem(REGION_STORAGE_KEY, TASHKENT_ID);
    renderRoutes(routes, `/data?region=${SAMARKAND_ID}`);
    expect(await screen.findByTestId("selected")).toHaveTextContent(SAMARKAND_ID);
  });

  it("без параметра берёт localStorage и возвращает регион в адрес при переходе", async () => {
    await signIn("d.yusupova");
    localStorage.setItem(REGION_STORAGE_KEY, SAMARKAND_ID);
    const { router } = renderRoutes(routes, "/data");
    await waitFor(() => expect(router.state.location.search).toBe(`?region=${SAMARKAND_ID}`));
    await router.navigate("/other");
    await waitFor(() => expect(router.state.location.search).toBe(`?region=${SAMARKAND_ID}`));
    expect(screen.getByTestId("selected")).toHaveTextContent(SAMARKAND_ID);
  });

  it("недоступный регион и «all» у не-суперадмина заменяются первым назначенным", async () => {
    await signIn("d.yusupova");
    const { router } = renderRoutes(routes, "/data?region=all");
    await waitFor(() => expect(router.state.location.search).toBe(`?region=${TASHKENT_ID}`));
    expect(screen.getByTestId("selected")).toHaveTextContent(TASHKENT_ID);
    expect(screen.queryByRole("button", { name: "pick-all" })).not.toBeInTheDocument();
  });

  it("единственный регион — переключатель не нужен", async () => {
    await signIn("l.nuriddinova");
    renderRoutes(routes, "/data");
    expect(await screen.findByTestId("single")).toHaveTextContent("true");
  });
});
