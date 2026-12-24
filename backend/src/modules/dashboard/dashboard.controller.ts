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
  type WaveWeekQuery,
  WaveWeekQuerySchema,
} from '../wave-weeks/dto/wave-week.dto';
import { DashboardAttentionService } from './dashboard-attention.service';
import { DashboardMarketsService } from './dashboard-markets.service';
import { DashboardNowService } from './dashboard-now.service';
import { DashboardSummaryService } from './dashboard-summary.service';
import { DASHBOARD_DOCS } from './dashboard.docs';
import {
  type DashboardAttention,
  type DashboardAttentionQuery,
  DashboardAttentionQuerySchema,
  DashboardAttentionSchema,
} from './dto/dashboard-attention.dto';
import {
  type DashboardLive,
  type DashboardLiveQuery,
  DashboardLiveQuerySchema,
  DashboardLiveSchema,
} from './dto/dashboard-live.dto';
import {
  type DashboardMatrix,
  DashboardMatrixSchema,
} from './dto/dashboard-matrix.dto';
import {
  type DashboardNow,
  type DashboardNowQuery,
  DashboardNowQuerySchema,
  DashboardNowSchema,
} from './dto/dashboard-now.dto';
import {
  type DashboardSummary,
  DashboardSummarySchema,
} from './dto/dashboard-summary.dto';

/** Дашборд офиса (BE-5.09): сводка, матрица покрытия, «Требуют внимания», «Сейчас в маркетах». */
@AdminController('dashboard', ApiTag.AdminDashboard)
@RequirePermissions(Permission.DashboardView)
export class DashboardController {
  constructor(
    private readonly summaries: DashboardSummaryService,
    private readonly markets: DashboardMarketsService,
    private readonly attentions: DashboardAttentionService,
    private readonly current: DashboardNowService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Сводка дашборда',
    description: DASHBOARD_DOCS.summary,
  })
  @ApiOkResponse({
    description: 'Сводка.',
    standardSchema: DashboardSummarySchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  summary(
    @Query({ schema: WaveWeekQuerySchema }) query: WaveWeekQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<DashboardSummary> {
    return this.summaries.summary(query, admin.regionScope);
  }

  @Get('now')
  @ApiOperation({
    summary: 'Что сделать сегодня',
    description: DASHBOARD_DOCS.now,
  })
  @ApiOkResponse({
    description: 'Счётчики и идущие сборы.',
    standardSchema: DashboardNowSchema,
  })
  @ApiStandardErrors()
  now(
    @Query({ schema: DashboardNowQuerySchema }) query: DashboardNowQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<DashboardNow> {
    return this.current.now(query, admin.regionScope);
  }

  @Get('matrix')
  @ApiOperation({
    summary: 'Матрица покрытия',
    description: DASHBOARD_DOCS.matrix,
  })
  @ApiOkResponse({
    description: 'Матрица.',
    standardSchema: DashboardMatrixSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  matrix(
    @Query({ schema: WaveWeekQuerySchema }) query: WaveWeekQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<DashboardMatrix> {
    return this.markets.matrix(query, admin.regionScope);
  }

  @Get('attention')
  @ApiOperation({
    summary: 'Требуют внимания',
    description: DASHBOARD_DOCS.attention,
  })
  @ApiOkResponse({
    description: 'Строки и маркеты.',
    standardSchema: DashboardAttentionSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  attention(
    @Query({ schema: DashboardAttentionQuerySchema })
    query: DashboardAttentionQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<DashboardAttention> {
    return this.attentions.attention(query, admin.regionScope);
  }

  @Get('live')
  @ApiOperation({
    summary: 'Сейчас в маркетах',
    description: DASHBOARD_DOCS.live,
  })
  @ApiOkResponse({
    description: 'Активные блокировки.',
    standardSchema: DashboardLiveSchema,
  })
  @ApiStandardErrors()
  live(
    @Query({ schema: DashboardLiveQuerySchema }) query: DashboardLiveQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<DashboardLive> {
    return this.markets.live(query, admin.regionScope);
  }
}
