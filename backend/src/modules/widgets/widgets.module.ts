import { Module } from '@nestjs/common';
import { AnalyticsModule } from '../analytics/analytics.module';
import { PromoHistoryModule } from '../promo-history/promo-history.module';
import { RegionsModule } from '../regions/regions.module';
import { WaveWeeksModule } from '../wave-weeks/wave-weeks.module';
import { BasketCostRepository } from './common/basket-cost.repository';
import { EmptyReasonService } from './common/empty-reason.service';
import { OperatorActivityRepository } from './common/operator-activity.repository';
import { OperatorActivityService } from './common/operator-activity.service';
import { PriceChangesRepository } from './common/price-changes.repository';
import { PriceChangesService } from './common/price-changes.service';
import { WidgetSkusRepository } from './common/widget-skus.repository';
import { PricedWavesRepository } from './common/priced-waves.repository';
import { WidgetWavesService } from './common/widget-waves.service';
import { WidgetsBasketsController } from './controllers/widgets-baskets.controller';
import { WidgetsCatalogController } from './controllers/widgets-catalog.controller';
import { WidgetsOperatorsController } from './controllers/widgets-operators.controller';
import { WidgetsPricesController } from './controllers/widgets-prices.controller';
import { DashboardLayoutController } from './layout/dashboard-layout.controller';
import { DashboardLayoutRepository } from './layout/dashboard-layout.repository';
import { DashboardLayoutService } from './layout/dashboard-layout.service';
import { BasketCostWidget } from './types/basket-cost/basket-cost.widget';
import { CategoryPricesWidget } from './types/category-prices/category-prices.widget';
import { CompetitorPromosWidget } from './types/competitor-promos/competitor-promos.widget';
import { InputQualityWidget } from './types/input-quality/input-quality.widget';
import { OperatorRatingWidget } from './types/operator-rating/operator-rating.widget';
import { OperatorVisitsWidget } from './types/operator-visits/operator-visits.widget';
import { PromoShareWidget } from './types/promo-share/promo-share.widget';
import { RegionComparisonWidget } from './types/region-comparison/region-comparison.widget';
import { SkuChainPricesWidget } from './types/sku-chain-prices/sku-chain-prices.widget';
import { SkuPriceHistoryWidget } from './types/sku-price-history/sku-price-history.widget';
import { TopRisersWidget } from './types/top-risers/top-risers.widget';
import { WaveCoverageWidget } from './types/wave-coverage/wave-coverage.widget';

/**
 * Виджеты дашборда (BE-7.04): каталог, данные каждого типа (`GET /admin/widgets/{type}`),
 * раскладка дашборда пользователя (`GET/PUT/DELETE /admin/dashboard/layout`).
 */
@Module({
  imports: [
    AnalyticsModule,
    PromoHistoryModule,
    RegionsModule,
    WaveWeeksModule,
  ],
  controllers: [
    WidgetsCatalogController,
    WidgetsPricesController,
    WidgetsBasketsController,
    WidgetsOperatorsController,
    DashboardLayoutController,
  ],
  providers: [
    WidgetWavesService,
    PricedWavesRepository,
    EmptyReasonService,
    WidgetSkusRepository,
    PriceChangesRepository,
    PriceChangesService,
    BasketCostRepository,
    OperatorActivityRepository,
    OperatorActivityService,
    DashboardLayoutRepository,
    DashboardLayoutService,
    SkuPriceHistoryWidget,
    SkuChainPricesWidget,
    TopRisersWidget,
    BasketCostWidget,
    CategoryPricesWidget,
    PromoShareWidget,
    CompetitorPromosWidget,
    RegionComparisonWidget,
    WaveCoverageWidget,
    OperatorRatingWidget,
    OperatorVisitsWidget,
    InputQualityWidget,
  ],
})
export class WidgetsModule {}
