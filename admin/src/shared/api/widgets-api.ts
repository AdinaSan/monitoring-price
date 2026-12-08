import type {
  DashboardLayout,
  PromoHistory,
  PromoHistoryQuery,
  SaveDashboardLayout,
  WidgetCatalog,
  WidgetData,
  WidgetFilters,
  WidgetType,
} from "./types-widgets";

/** Виджеты дашборда, раскладка и история промо (`Admin · Widgets`, право `dashboard.view`). */
export interface WidgetsApi {
  /** `GET /admin/widgets`: статичный каталог — можно кешировать на сессию. */
  getWidgetCatalog: () => Promise<WidgetCatalog>;
  /**
   * `GET /admin/widgets/{type}`: данные виджета; фильтры раскладки уходят query-параметрами
   * (только те, что понимает эндпоинт). Нет обязательного `sku_id` — ошибка до запроса.
   * 403 `region_not_allowed`, 404 (нет SKU / волны / недели).
   */
  getWidgetData: (type: WidgetType, filters: WidgetFilters) => Promise<WidgetData>;
  /** `GET /admin/dashboard/layout`: своя раскладка; не сохраняли — раскладка роли (`is_default`). */
  getDashboardLayout: () => Promise<DashboardLayout>;
  /** `PUT /admin/dashboard/layout`: заменить раскладку целиком; 422 с путём поля, 403 чужой регион. */
  saveDashboardLayout: (body: SaveDashboardLayout) => Promise<DashboardLayout>;
  /** `DELETE /admin/dashboard/layout`: «Сбросить дашборд» — ответ раскладка роли. */
  resetDashboardLayout: () => Promise<DashboardLayout>;
  /** `GET /admin/promo-history`: эпизоды акций конкурентов по SKU и частота по сетям; 404 — нет SKU. */
  getPromoHistory: (query: PromoHistoryQuery) => Promise<PromoHistory>;
}
