import { Get, Param } from '@nestjs/common';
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
  type RowHistory,
  RowHistorySchema,
  RowIdParamSchema,
} from './dto/row-history.dto';
import { ROW_HISTORY_RESPONSE_EXAMPLE } from './dto/row-history.examples';
import { ROW_HISTORY_DOCS } from './row-history.docs';
import { RowHistoryService } from './row-history.service';

@AdminController('rows', ApiTag.AdminReview)
export class RowHistoryController {
  constructor(private readonly history: RowHistoryService) {}

  @Get(':id/history')
  @RequirePermissions(Permission.ReviewView)
  @ApiOperation({
    summary: 'История строки',
    description: ROW_HISTORY_DOCS.list,
  })
  @ApiOkResponse({
    description: 'События строки от старых к новым.',
    standardSchema: RowHistorySchema,
    example: ROW_HISTORY_RESPONSE_EXAMPLE,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  list(
    @Param('id', { schema: RowIdParamSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<RowHistory> {
    return this.history.list(id, admin.regionScope);
  }
}
