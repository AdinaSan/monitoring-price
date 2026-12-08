import {
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Query,
} from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { ApiTag } from '../../common/swagger/api-tags';
import type { AdminPrincipal } from '../access/admin-principal';
import {
  Actor,
  CurrentAdmin,
} from '../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import {
  HistoryWaveIdParamSchema,
  HistoryWaveListSchema,
  type HistoryWaveDto,
  type HistoryWaveQuery,
  HistoryWaveQuerySchema,
} from './dto/history-wave.dto';
import { HISTORY_DOCS } from './history-import.docs';
import { HistoryWavesService } from './history-waves.service';

@AdminController('history-waves', ApiTag.AdminIndexes)
export class HistoryWavesController {
  constructor(private readonly waves: HistoryWavesService) {}

  @Get()
  @RequirePermissions(Permission.IndexesView)
  @ApiOperation({
    summary: 'Загруженные прошлые волны',
    description: HISTORY_DOCS.list,
  })
  @ApiOkResponse({
    description: 'Прошлые волны.',
    standardSchema: HistoryWaveListSchema,
  })
  @ApiStandardErrors()
  async list(
    @Query({ schema: HistoryWaveQuerySchema }) query: HistoryWaveQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<{ items: HistoryWaveDto[] }> {
    return { items: await this.waves.list(query, admin.regionScope) };
  }

  @Delete(':id')
  @RequirePermissions(Permission.SettingsManage)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Удалить прошлую волну',
    description: HISTORY_DOCS.delete,
  })
  @ApiNoContentResponse({ description: 'Удалена.' })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  delete(
    @Param('id', { schema: HistoryWaveIdParamSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<void> {
    return this.waves.delete(id, admin.regionScope, actor);
  }
}
