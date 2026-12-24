import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { ROUTES } from "@/shared/config/routes";
import { renderRoutes } from "@/test/render";
import { SettingsLocationsPage } from "./SettingsLocationsPage";

const routes = [
  { path: ROUTES.settingsLocations, element: <SettingsLocationsPage /> },
  ...[ROUTES.settingsCompetitors, ROUTES.settingsOurStores, ROUTES.settingsRegions].map((path) => ({
    path,
    element: <p>{path}</p>,
  })),
];

describe("Старый адрес «Маркеты и регионы»", () => {
  it.each([
    ["", ROUTES.settingsCompetitors],
    ["?tab=markets", ROUTES.settingsCompetitors],
    ["?tab=chains", ROUTES.settingsCompetitors],
    ["?tab=regions", ROUTES.settingsRegions],
    ["?tab=ours", ROUTES.settingsOurStores],
  ])("%s → %s", async (search, target) => {
    renderRoutes(routes, `${ROUTES.settingsLocations}${search}`);
    expect(await screen.findByText(target)).toBeInTheDocument();
  });
});
