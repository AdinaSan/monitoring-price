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
  type CompetitorPromosQuery,
  CompetitorPromosQuerySchema,
  type CompetitorPromosWidgetData,
  CompetitorPromosWidgetSchema,
} from '../types/competitor-promos/competitor-promos.dto';
import { CompetitorPromosWidget } from '../types/competitor-promos/competitor-promos.widget';
import {
  type SkuChainPricesQuery,
  SkuChainPricesQuerySchema,
  type SkuChainPricesWidgetData,
  SkuChainPricesWidgetSchema,
} from '../types/sku-chain-prices/sku-chain-prices.dto';
import { SkuChainPricesWidget } from '../types/sku-chain-prices/sku-chain-prices.widget';
import {
  type SkuPriceHistoryQuery,
  SkuPriceHistoryQuerySchema,
  type SkuPriceHistoryWidgetData,
  SkuPriceHistoryWidgetSchema,
} from '../types/sku-price-history/sku-price-history.dto';
import { SkuPriceHistoryWidget } from '../types/sku-price-history/sku-price-history.widget';
import {
  type TopRisersQuery,
  TopRisersQuerySchema,
  type TopRisersWidgetData,
  TopRisersWidgetSchema,
} from '../types/top-risers/top-risers.dto';
import { TopRisersWidget } from '../types/top-risers/top-risers.widget';
import { WidgetType } from '../widget.enums';
import { WIDGETS_ROUTE } from '../widgets.constants';
import { WIDGETS_DOCS } from '../widgets.docs';

const DATA = 'Данные виджета.';

/** Виджеты раздела «Цены и SKU» (BE-7.04). */
@AdminController(WIDGETS_ROUTE, ApiTag.AdminWidgets)
@RequirePermissions(Permission.DashboardView)
export class WidgetsPricesController {
  constructor(
    private readonly skuPriceHistory: SkuPriceHistoryWidget,
    private readonly skuChainPrices: SkuChainPricesWidget,
    private readonly topRisers: TopRisersWidget,
    private readonly competitorPromos: CompetitorPromosWidget,
  ) {}

  @Get(WidgetType.SkuPriceHistory)
  @ApiOperation({
    summary: 'Виджет «История цены SKU»',
    description: WIDGETS_DOCS[WidgetType.SkuPriceHistory],
  })
  @ApiOkResponse({
    description: DATA,
    standardSchema: SkuPriceHistoryWidgetSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  skuPriceHistoryData(
    @Query({ schema: SkuPriceHistoryQuerySchema }) query: SkuPriceHistoryQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<SkuPriceHistoryWidgetData> {
    return this.skuPriceHistory.load(query, admin.regionScope);
  }

  @Get(WidgetType.SkuChainPrices)
  @ApiOperation({
    summary: 'Виджет «Цена SKU по сетям»',
    description: WIDGETS_DOCS[WidgetType.SkuChainPrices],
  })
  @ApiOkResponse({
    description: DATA,
    standardSchema: SkuChainPricesWidgetSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  skuChainPricesData(
    @Query({ schema: SkuChainPricesQuerySchema }) query: SkuChainPricesQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<SkuChainPricesWidgetData> {
    return this.skuChainPrices.load(query, admin.regionScope);
  }

  @Get(WidgetType.TopRisers)
  @ApiOperation({
    summary: 'Виджет «Самые подорожавшие»',
    description: WIDGETS_DOCS[WidgetType.TopRisers],
  })
  @ApiOkResponse({ description: DATA, standardSchema: TopRisersWidgetSchema })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  topRisersData(
    @Query({ schema: TopRisersQuerySchema }) query: TopRisersQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<TopRisersWidgetData> {
    return this.topRisers.load(query, admin.regionScope);
  }

  @Get(WidgetType.CompetitorPromos)
  @ApiOperation({
    summary: 'Виджет «Промо конкурентов по SKU»',
    description: WIDGETS_DOCS[WidgetType.CompetitorPromos],
  })
  @ApiOkResponse({
    description: DATA,
    standardSchema: CompetitorPromosWidgetSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  competitorPromosData(
    @Query({ schema: CompetitorPromosQuerySchema })
    query: CompetitorPromosQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<CompetitorPromosWidgetData> {
    return this.competitorPromos.load(query, admin.regionScope);
  }
}
