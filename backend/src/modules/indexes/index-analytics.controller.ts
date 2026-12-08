import { Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { ApiTag } from '../../common/swagger/api-tags';
import type { AdminPrincipal } from '../access/admin-principal';
import { CurrentAdmin } from '../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import {
  type ContributionQuery,
  ContributionQuerySchema,
  type ContributionsDto,
  ContributionsSchema,
  type TrendDto,
  type TrendQuery,
  TrendQuerySchema,
  TrendSchema,
} from './dto/index-trend.dto';
import {
  type MarketMedianDto,
  type MarketMedianQuery,
  MarketMedianQuerySchema,
  MarketMedianSchema,
} from './dto/market-median.dto';
import { IndexTrendsService } from './index-trends.service';
import { INDEXES_DOCS } from './indexes.docs';
import { MarketMedianService } from './market-median.service';

@AdminController('indexes', ApiTag.AdminIndexes)
@RequirePermissions(Permission.IndexesView)
export class IndexAnalyticsController {
  constructor(
    private readonly trends: IndexTrendsService,
    private readonly median: MarketMedianService,
  ) {}

  @Get('trend')
  @ApiOperation({
    summary: 'Тренд PI по волнам',
    description: INDEXES_DOCS.trend,
  })
  @ApiOkResponse({
    description: 'PI сетей по волнам.',
    standardSchema: TrendSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  trend(
    @Query({ schema: TrendQuerySchema }) query: TrendQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<TrendDto> {
    return this.trends.trend(query, admin.regionScope);
  }

  @Get('contributions')
  @ApiOperation({
    summary: 'SKU с наибольшим вкладом в PI',
    description: INDEXES_DOCS.contributions,
  })
  @ApiOkResponse({
    description: 'SKU по убыванию вклада.',
    standardSchema: ContributionsSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  contributions(
    @Query({ schema: ContributionQuerySchema }) query: ContributionQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<ContributionsDto> {
    return this.trends.contributions(query, admin.regionScope);
  }

  @Get('market-median')
  @ApiOperation({
    summary: 'Медиана рынка по SKU и PI к медиане',
    description: INDEXES_DOCS.marketMedian,
  })
  @ApiOkResponse({
    description: 'Медиана, минимум и максимум по SKU.',
    standardSchema: MarketMedianSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  marketMedian(
    @Query({ schema: MarketMedianQuerySchema }) query: MarketMedianQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<MarketMedianDto> {
    return this.median.list(query, admin.regionScope);
  }
}
