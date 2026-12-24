import type { RouteObject } from "react-router";
import { createBrowserRouter } from "react-router";
import { AppLayout } from "@/app/layout/AppLayout";
import { ROUTE_PERMISSION, type GuardedRoute } from "@/shared/config/access";
import { ROUTES } from "@/shared/config/routes";
import { RequireAuth, RequirePermission } from "./guards";
import { lazyPage } from "./lazy-page";
import { RouteErrorScreen } from "./RouteErrorScreen";
import { RouteFallback } from "./RouteFallback";

/** Страница раздела под охраной права из `ROUTE_PERMISSION`. */
function guarded(path: GuardedRoute, load: Parameters<typeof lazyPage>[1]): RouteObject {
  return {
    element: <RequirePermission permission={ROUTE_PERMISSION[path]} />,
    children: [lazyPage(path, load)],
  };
}

export const router = createBrowserRouter([
  {
    hydrateFallbackElement: <RouteFallback />,
    errorElement: <RouteErrorScreen />,
    children: [
      lazyPage(ROUTES.login, () => import("@/pages/login").then((m) => m.LoginPage)),
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppLayout />,
            children: [
              guarded(ROUTES.dashboard, () =>
                import("@/pages/dashboard").then((m) => m.DashboardPage),
              ),
              guarded(ROUTES.widgets, () =>
                import("@/pages/widgets").then((m) => m.WidgetsCatalogPage),
              ),
              guarded(ROUTES.review, () => import("@/pages/review").then((m) => m.ReviewPage)),
              guarded(ROUTES.photos, () => import("@/pages/photos").then((m) => m.PhotosPage)),
              guarded(ROUTES.export, () => import("@/pages/export").then((m) => m.ExportPage)),
              guarded(ROUTES.indexes, () => import("@/pages/indexes").then((m) => m.IndexesPage)),
              guarded(ROUTES.indexesHistoryImport, () =>
                import("@/pages/indexes").then((m) => m.IndexesHistoryImportPage),
              ),
              guarded(ROUTES.operators, () =>
                import("@/pages/operators").then((m) => m.OperatorsPage),
              ),
              guarded(ROUTES.operator, () =>
                import("@/pages/operator-profile").then((m) => m.OperatorProfilePage),
              ),
              {
                path: ROUTES.settings,
                lazy: async () => ({
                  Component: await import("@/pages/settings").then((m) => m.SettingsLayout),
                }),
                children: [
                  {
                    index: true,
                    lazy: async () => ({
                      Component: await import("@/pages/settings").then((m) => m.SettingsIndexPage),
                    }),
                  },
                  guarded(ROUTES.settingsBaskets, () =>
                    import("@/pages/settings-baskets").then((m) => m.SettingsBasketsPage),
                  ),
                  {
                    // Запись настроек: то же право, что у списка корзин.
                    element: (
                      <RequirePermission permission={ROUTE_PERMISSION[ROUTES.settingsBaskets]} />
                    ),
                    children: [
                      lazyPage(ROUTES.settingsBasketNew, () =>
                        import("@/pages/settings-basket-new").then((m) => m.SettingsBasketNewPage),
                      ),
                    ],
                  },
                  guarded(ROUTES.settingsBasket, () =>
                    import("@/pages/settings-basket").then((m) => m.SettingsBasketPage),
                  ),
                  guarded(ROUTES.settingsBasketImport, () =>
                    import("@/pages/settings-basket-import").then(
                      (m) => m.SettingsBasketImportPage,
                    ),
                  ),
                  guarded(ROUTES.settingsSkus, () =>
                    import("@/pages/settings-skus").then((m) => m.SettingsSkusPage),
                  ),
                  guarded(ROUTES.settingsSkusImport, () =>
                    import("@/pages/settings-skus").then((m) => m.SettingsSkusImportPage),
                  ),
                  guarded(ROUTES.settingsCompetitors, () =>
                    import("@/pages/settings-competitors").then((m) => m.SettingsCompetitorsPage),
                  ),
                  guarded(ROUTES.settingsCompetitorsImport, () =>
                    import("@/pages/settings-competitors").then(
                      (m) => m.SettingsCompetitorsImportPage,
                    ),
                  ),
                  guarded(ROUTES.settingsOurStores, () =>
                    import("@/pages/settings-our-stores").then((m) => m.SettingsOurStoresPage),
                  ),
                  guarded(ROUTES.settingsRegions, () =>
                    import("@/pages/settings-regions").then((m) => m.SettingsRegionsPage),
                  ),
                  guarded(ROUTES.settingsLocations, () =>
                    import("@/pages/settings-locations").then((m) => m.SettingsLocationsPage),
                  ),
                  guarded(ROUTES.settingsSkuPricingImport, () =>
                    import("@/pages/settings-sku-pricing-import").then(
                      (m) => m.SettingsSkuPricingImportPage,
                    ),
                  ),
                  guarded(ROUTES.settingsParameters, () =>
                    import("@/pages/settings-parameters").then((m) => m.SettingsParametersPage),
                  ),
                  guarded(ROUTES.settingsMetrics, () =>
                    import("@/pages/settings-metrics").then((m) => m.SettingsMetricsPage),
                  ),
                  guarded(ROUTES.settingsRoles, () =>
                    import("@/pages/settings-roles").then((m) => m.SettingsRolesPage),
                  ),
                  guarded(ROUTES.settingsBot, () =>
                    import("@/pages/settings-bot").then((m) => m.SettingsBotPage),
                  ),
                ],
              },
              lazyPage(ROUTES.profile, () => import("@/pages/profile").then((m) => m.ProfilePage)),
              {
                path: ROUTES.help,
                lazy: async () => ({
                  Component: await import("@/pages/help").then((m) => m.HelpLayout),
                }),
                children: [
                  lazyPage(ROUTES.helpArticle, () =>
                    import("@/pages/help").then((m) => m.HelpArticlePage),
                  ),
                ],
              },
              lazyPage(ROUTES.noAccess, () =>
                import("@/pages/no-access").then((m) => m.NoAccessPage),
              ),
              lazyPage(ROUTES.notFound, () =>
                import("@/pages/not-found").then((m) => m.NotFoundPage),
              ),
            ],
          },
        ],
      },
    ],
  },
]);
