import { Body, Get, HttpCode, HttpStatus, Post, Query } from '@nestjs/common';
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
  type PiQuery,
  PiQuerySchema,
  PiRecalculateRequestSchema,
  PiRecalculateResultSchema,
  type PiReportDto,
  PiReportSchema,
} from './dto/pi.dto';
import { PI_DOCS } from './pi.docs';
import { PiService } from './pi.service';

@AdminController('pi', ApiTag.AdminIndexes)
export class PiController {
  constructor(private readonly pi: PiService) {}

  @Get()
  @RequirePermissions(Permission.IndexesView)
  @ApiOperation({ summary: 'Прайс-индекс волны', description: PI_DOCS.report })
  @ApiOkResponse({
    description: 'PI по разрезам.',
    standardSchema: PiReportSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  async report(
    @Query({ schema: PiQuerySchema }) query: PiQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<PiReportDto> {
    const report = await this.pi.report(
      query.wave_id,
      query.official,
      admin.regionScope,
    );
    return {
      wave_id: query.wave_id,
      official: query.official,
      formula: report.metric.metric.formula,
      formula_version: report.metric.metric.version,
      pending_check: report.pendingCheck,
      items: report.items.map((item) => ({
        slice: item.slice,
        chain_id: item.chainId,
        region_id: item.regionId,
        category_id: item.categoryId,
        km_number: item.kmNumber,
        pi: item.pi,
        found: item.found,
        total: item.total,
        analog: item.analog,
      })),
    };
  }

  @Post('recalculate')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(Permission.ReviewApprove)
  @ApiOperation({
    summary: 'Пересчитать официальный PI',
    description: PI_DOCS.recalculate,
  })
  @ApiOkResponse({
    description: 'Снимок записан.',
    standardSchema: PiRecalculateResultSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  async recalculate(
    @Body({ schema: PiRecalculateRequestSchema }) body: { wave_id: string },
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<{ snapshots: number }> {
    return {
      snapshots: await this.pi.recalculate(body.wave_id, admin.regionScope),
    };
  }
}
