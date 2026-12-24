import { Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import { ApiTag } from '../../common/swagger/api-tags';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import {
  SKU_SETS_OVERVIEW_EXAMPLE,
  type SkuSetsOverview,
  SkuSetsOverviewSchema,
} from './dto/sku-sets.dto';
import { SkuSetsService } from './sku-sets.service';
import { SKUS_DOCS } from './skus.docs';

@AdminController('skus/sets', ApiTag.AdminCatalog)
@RequirePermissions(Permission.SettingsManage)
export class SkuSetsController {
  constructor(private readonly sets: SkuSetsService) {}

  @Get()
  @ApiOperation({ summary: 'Наборы SKU: сводка', description: SKUS_DOCS.sets })
  @ApiOkResponse({
    description: 'Сводка по каждому набору.',
    standardSchema: SkuSetsOverviewSchema,
    example: SKU_SETS_OVERVIEW_EXAMPLE,
  })
  @ApiStandardErrors()
  overview(): Promise<SkuSetsOverview> {
    return this.sets.overview();
  }
}
