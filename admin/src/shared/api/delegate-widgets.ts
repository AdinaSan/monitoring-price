import type { ResolveApi } from "./delegate";
import type { WidgetsApi } from "./widgets-api";

/** Делегат виджетов, раскладки дашборда и истории промо. */
export function delegateWidgets(resolve: ResolveApi): WidgetsApi {
  return {
    getWidgetCatalog: async () => (await resolve()).getWidgetCatalog(),
    getWidgetData: async (type, filters) => (await resolve()).getWidgetData(type, filters),
    getDashboardLayout: async () => (await resolve()).getDashboardLayout(),
    saveDashboardLayout: async (body) => (await resolve()).saveDashboardLayout(body),
    resetDashboardLayout: async () => (await resolve()).resetDashboardLayout(),
    getPromoHistory: async (query) => (await resolve()).getPromoHistory(query),
  };
}
