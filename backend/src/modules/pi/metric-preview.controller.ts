import { Body, HttpCode, HttpStatus, Post } from '@nestjs/common';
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
  type MetricPreview,
  type MetricPreviewRequest,
  MetricPreviewRequestSchema,
  MetricPreviewSchema,
} from './dto/pi.dto';
import { PI_DOCS } from './pi.docs';
import { PiService } from './pi.service';

/** `POST /admin/metrics/preview` — часть «Метрики и формулы», но считает по данным PI. */
@AdminController('metrics', ApiTag.AdminMetrics)
@RequirePermissions(Permission.SettingsManage)
export class MetricPreviewController {
  constructor(private readonly pi: PiService) {}

  @Post('preview')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Предпросмотр формулы на волне',
    description: PI_DOCS.preview,
  })
  @ApiOkResponse({
    description: 'Значения по разрезам.',
    standardSchema: MetricPreviewSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.METRIC_FORMULA_INVALID)
  async preview(
    @Body({ schema: MetricPreviewRequestSchema }) body: MetricPreviewRequest,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<MetricPreview> {
    const slices = await this.pi.preview(
      {
        waveId: body.wave_id,
        formula: body.formula,
        level: body.level,
        official: body.official,
      },
      admin.regionScope,
    );
    return {
      items: slices.map((slice) => ({
        chain_id: slice.chainId,
        region_id: slice.regionId,
        sku_id: slice.skuId,
        category_id: slice.categoryId,
        km_number: slice.kmNumber,
        value: slice.value,
        rows: slice.rows,
      })),
    };
  }
}
