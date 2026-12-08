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
import { type PromoHistory, PromoHistorySchema } from './dto/promo-history.dto';
import {
  type PromoHistoryQuery,
  PromoHistoryQuerySchema,
} from './dto/promo-history-query.dto';
import { PROMO_HISTORY_DOCS } from './promo-history.docs';
import { PromoHistoryService } from './promo-history.service';

/** История промо конкурентов по SKU (BE-7.03). */
@AdminController('promo-history', ApiTag.AdminWidgets)
@RequirePermissions(Permission.DashboardView)
export class PromoHistoryController {
  constructor(private readonly history: PromoHistoryService) {}

  @Get()
  @ApiOperation({
    summary: 'История промо конкурентов по SKU',
    description: PROMO_HISTORY_DOCS.list,
  })
  @ApiOkResponse({
    description: 'Эпизоды акций и сводка частоты.',
    standardSchema: PromoHistorySchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  list(
    @Query({ schema: PromoHistoryQuerySchema }) query: PromoHistoryQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<PromoHistory> {
    return this.history.list(query, admin.regionScope);
  }
}
