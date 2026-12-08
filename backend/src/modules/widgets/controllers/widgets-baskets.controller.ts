import { Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AdminController } from '../../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { ApiTag } from '../../../common/swagger/api-tags';
import type { AdminPrincipal } from '../../access/admin-principal';
import { CurrentAdmin } from '../../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../../access/decorators/require-permissions.decorator';
import { Permission } from '../../access/permission.enum';
import {
  type BasketCostQuery,
  BasketCostQuerySchema,
  type BasketCostWidgetData,
  BasketCostWidgetSchema,
} from '../types/basket-cost/basket-cost.dto';
import { BasketCostWidget } from '../types/basket-cost/basket-cost.widget';
import {
  type CategoryPricesQuery,
  CategoryPricesQuerySchema,
  type CategoryPricesWidgetData,
  CategoryPricesWidgetSchema,
} from '../types/category-prices/category-prices.dto';
import { CategoryPricesWidget } from '../types/category-prices/category-prices.widget';
import {
  type PromoShareQuery,
  PromoShareQuerySchema,
  type PromoShareWidgetData,
  PromoShareWidgetSchema,
} from '../types/promo-share/promo-share.dto';
import { PromoShareWidget } from '../types/promo-share/promo-share.widget';
import {
  type RegionComparisonQuery,
  RegionComparisonQuerySchema,
  type RegionComparisonWidgetData,
  RegionComparisonWidgetSchema,
} from '../types/region-comparison/region-comparison.dto';
import { RegionComparisonWidget } from '../types/region-comparison/region-comparison.widget';
import {
  type WaveCoverageQuery,
  WaveCoverageQuerySchema,
  type WaveCoverageWidgetData,
  WaveCoverageWidgetSchema,
} from '../types/wave-coverage/wave-coverage.dto';
import { WaveCoverageWidget } from '../types/wave-coverage/wave-coverage.widget';
import { WidgetType } from '../widget.enums';
import { WIDGETS_ROUTE } from '../widgets.constants';
import { WIDGETS_DOCS } from '../widgets.docs';

const DATA = 'Данные виджета.';

/** Виджеты разделов «Категории и корзины», «Маркеты и регионы», «Сбор и проверка» (BE-7.04). */
@AdminController(WIDGETS_ROUTE, ApiTag.AdminWidgets)
@RequirePermissions(Permission.DashboardView)
export class WidgetsBasketsController {
  constructor(
    private readonly basketCost: BasketCostWidget,
    private readonly categoryPrices: CategoryPricesWidget,
    private readonly promoShare: PromoShareWidget,
    private readonly regionComparison: RegionComparisonWidget,
    private readonly waveCoverage: WaveCoverageWidget,
  ) {}

  @Get(WidgetType.BasketCost)
  @ApiOperation({
    summary: 'Виджет «Стоимость корзины»',
    description: WIDGETS_DOCS[WidgetType.BasketCost],
  })
  @ApiOkResponse({ description: DATA, standardSchema: BasketCostWidgetSchema })
  @ApiStandardErrors()
  basketCostData(
    @Query({ schema: BasketCostQuerySchema }) query: BasketCostQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<BasketCostWidgetData> {
    return this.basketCost.load(query, admin.regionScope);
  }

  @Get(WidgetType.CategoryPrices)
  @ApiOperation({
    summary: 'Виджет «Цены по категориям»',
    description: WIDGETS_DOCS[WidgetType.CategoryPrices],
  })
  @ApiOkResponse({
    description: DATA,
    standardSchema: CategoryPricesWidgetSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  categoryPricesData(
    @Query({ schema: CategoryPricesQuerySchema }) query: CategoryPricesQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<CategoryPricesWidgetData> {
    return this.categoryPrices.load(query, admin.regionScope);
  }

  @Get(WidgetType.PromoShare)
  @ApiOperation({
    summary: 'Виджет «Доля промо»',
    description: WIDGETS_DOCS[WidgetType.PromoShare],
  })
  @ApiOkResponse({ description: DATA, standardSchema: PromoShareWidgetSchema })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  promoShareData(
    @Query({ schema: PromoShareQuerySchema }) query: PromoShareQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<PromoShareWidgetData> {
    return this.promoShare.load(query, admin.regionScope);
  }

  @Get(WidgetType.RegionComparison)
  @ApiOperation({
    summary: 'Виджет «Сравнение регионов»',
    description: WIDGETS_DOCS[WidgetType.RegionComparison],
  })
  @ApiOkResponse({
    description: DATA,
    standardSchema: RegionComparisonWidgetSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  regionComparisonData(
    @Query({ schema: RegionComparisonQuerySchema })
    query: RegionComparisonQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<RegionComparisonWidgetData> {
    return this.regionComparison.load(query, admin.regionScope);
  }

  @Get(WidgetType.WaveCoverage)
  @ApiOperation({
    summary: 'Виджет «Покрытие волны»',
    description: WIDGETS_DOCS[WidgetType.WaveCoverage],
  })
  @ApiOkResponse({
    description: DATA,
    standardSchema: WaveCoverageWidgetSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  waveCoverageData(
    @Query({ schema: WaveCoverageQuerySchema }) query: WaveCoverageQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<WaveCoverageWidgetData> {
    return this.waveCoverage.load(query, admin.regionScope);
  }
}
