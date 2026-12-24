import { Body, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { ApiTag } from '../../common/swagger/api-tags';
import { Actor } from '../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import { BasketIdParamSchema } from '../baskets/dto/basket-requests.dto';
import {
  type GenerateWaveRequest,
  GenerateWaveRequestSchema,
  type GenerateWaveResult,
  GenerateWaveResultSchema,
  type NextWavePreview,
  NextWavePreviewSchema,
} from './dto/wave-actions.dto';
import { NEXT_WAVE_EXAMPLE, WAVE_DETAIL_EXAMPLE } from './dto/waves.examples';
import { WaveActionsService } from './wave-actions.service';
import { WAVES_DOCS } from './waves.docs';

/** Волны конкретной корзины: превью следующей и ручное создание (`/admin/baskets/{id}/…`). */
@AdminController('baskets', ApiTag.AdminWaves)
export class BasketWavesController {
  constructor(private readonly actions: WaveActionsService) {}

  @Get(':id/next-wave')
  @RequirePermissions(Permission.DashboardView)
  @ApiOperation({
    summary: 'Следующая волна корзины',
    description: WAVES_DOCS.nextWave,
  })
  @ApiOkResponse({
    description: 'Превью.',
    standardSchema: NextWavePreviewSchema,
    example: NEXT_WAVE_EXAMPLE,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  nextWave(
    @Param('id', { schema: BasketIdParamSchema }) id: string,
  ): Promise<NextWavePreview> {
    return this.actions.nextWave(id);
  }

  @Post(':id/waves/generate')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(Permission.SettingsManage)
  @ApiOperation({
    summary: 'Создать волну сейчас',
    description: WAVES_DOCS.generate,
  })
  @ApiOkResponse({
    description: 'Волна этой недели (созданная сейчас или уже существовавшая).',
    standardSchema: GenerateWaveResultSchema,
    example: { created: true, wave: WAVE_DETAIL_EXAMPLE },
  })
  @ApiStandardErrors(
    ErrorCode.NOT_FOUND,
    ErrorCode.BASKET_ARCHIVED,
    ErrorCode.BASKET_NO_ACTIVE_VERSION,
    ErrorCode.BASKET_NOTHING_TO_COLLECT,
  )
  generate(
    @Param('id', { schema: BasketIdParamSchema }) id: string,
    @Body({ schema: GenerateWaveRequestSchema }) body: GenerateWaveRequest,
    @Actor() actor: ActorContext,
  ): Promise<GenerateWaveResult> {
    return this.actions.generateNow(id, body, actor);
  }
}
