import type { WidgetsApi } from "../widgets-api";
import type {
  DashboardLayout,
  LayoutWidget,
  WidgetData,
  WidgetFilters,
  WidgetType,
} from "../types";
import type { MockContext } from "./context";
import { requireAccess } from "./monitoring-scope";
import { notFoundError } from "./errors";
import { validationError } from "./staff-validation";
import { buildCatalog, defaultLayout, widgetIssues } from "./widgets-catalog";
import { buildBasketCost, buildChainPrices, buildRegionComparison } from "./widgets-geo";
import { buildInputQuality, buildOperatorRating, buildOperatorVisits } from "./widgets-operators";
import { buildCompetitorPromos, buildPriceHistory, buildPromoHistory } from "./widgets-promo";
import type { WidgetSources } from "./widgets-refs";
import { widgetUser } from "./widgets-scope";
import {
  buildCategoryPrices,
  buildCoverage,
  buildPromoShare,
  buildTopRisers,
} from "./widgets-wave";

/** Не больше виджетов в раскладке — как `SaveDashboardLayout.widgets.maxItems`. */
const MAX_WIDGETS = 24;

type Builder = (ctx: MockContext, sources: WidgetSources, filters: WidgetFilters) => WidgetData;

const withSku =
  (build: (sources: WidgetSources, filters: WidgetFilters) => WidgetData): Builder =>
  (ctx, sources, filters) => {
    widgetUser(ctx, filters.region_id);
    if (filters.sku_id === undefined) throw notFoundError();
    return build(sources, filters);
  };

const BUILDERS: Readonly<Record<WidgetType, Builder>> = {
  sku_price_history: withSku(buildPriceHistory),
  sku_chain_prices: buildChainPrices,
  top_risers: buildTopRisers,
  basket_cost: buildBasketCost,
  category_prices: buildCategoryPrices,
  promo_share: buildPromoShare,
  competitor_promos: withSku(buildCompetitorPromos),
  region_comparison: buildRegionComparison,
  wave_coverage: buildCoverage,
  operator_rating: buildOperatorRating,
  operator_visits: buildOperatorVisits,
  input_quality: buildInputQuality,
};

interface SavedLayout {
  widgets: LayoutWidget[];
  updatedAt: string;
}

/**
 * Каталог виджетов, данные 12 виджетов (из мира мониторинга и детерминированных рядов),
 * раскладка дашборда каждого сотрудника (в памяти) и история промо конкурентов.
 */
export function createWidgetHandlers(ctx: MockContext, sources: WidgetSources): WidgetsApi {
  const layouts = new Map<string, SavedLayout>();
  const view = (userId: string, role: Parameters<typeof defaultLayout>[0]): DashboardLayout => {
    const saved = layouts.get(userId);
    return saved
      ? { widgets: structuredClone(saved.widgets), is_default: false, updated_at: saved.updatedAt }
      : { widgets: defaultLayout(role), is_default: true, updated_at: null };
  };
  return {
    getWidgetCatalog: async () => {
      await ctx.pause();
      requireAccess(ctx, "dashboard.view");
      return buildCatalog();
    },
    getWidgetData: async (type, filters) => {
      await ctx.pause();
      return BUILDERS[type](ctx, sources, filters);
    },
    getDashboardLayout: async () => {
      await ctx.pause();
      const user = requireAccess(ctx, "dashboard.view");
      return view(user.id, user.role);
    },
    saveDashboardLayout: async (body) => {
      await ctx.pause();
      const user = requireAccess(ctx, "dashboard.view");
      const issues = body.widgets.flatMap(widgetIssues);
      const ids = body.widgets.map((item) => item.id);
      if (new Set(ids).size !== ids.length) {
        issues.push({ path: "widgets", code: "duplicate", message: "widget ids must be unique" });
      }
      if (body.widgets.length > MAX_WIDGETS) {
        issues.push({ path: "widgets", code: "too_big", message: "too many widgets" });
      }
      if (issues.length > 0) throw validationError(issues);
      for (const item of body.widgets) widgetUser(ctx, item.filters.region_id);
      layouts.set(user.id, {
        widgets: structuredClone(body.widgets),
        updatedAt: new Date(ctx.now()).toISOString(),
      });
      return view(user.id, user.role);
    },
    resetDashboardLayout: async () => {
      await ctx.pause();
      const user = requireAccess(ctx, "dashboard.view");
      layouts.delete(user.id);
      return view(user.id, user.role);
    },
    getPromoHistory: async (query) => {
      await ctx.pause();
      widgetUser(ctx, query.region_id);
      return buildPromoHistory(sources, query);
    },
  };
}
