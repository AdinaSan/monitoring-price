import {
  Body,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import type { Paginated } from '../../common/dto/pagination.dto';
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
  type Wave,
  type WaveDetail,
  WaveDetailSchema,
  WavePageSchema,
} from './dto/wave.dto';
import {
  type CloseWaveResult,
  CloseWaveResultSchema,
  type NextWavesQuery,
  NextWavesQuerySchema,
  type NextWavesResponse,
  NextWavesResponseSchema,
  type UpdateWaveRequest,
  UpdateWaveRequestSchema,
} from './dto/wave-actions.dto';
import {
  type ListWaveTasksQuery,
  ListWaveTasksQuerySchema,
  type ListWavesQuery,
  ListWavesQuerySchema,
  WaveIdParamSchema,
  type WaveTask,
  WaveTaskPageSchema,
} from './dto/wave-task.dto';
import {
  NEXT_WAVE_EXAMPLE,
  WAVE_DETAIL_EXAMPLE,
  WAVE_RESPONSE_EXAMPLE,
  WAVE_TASK_EXAMPLE,
} from './dto/waves.examples';
import { WavesService } from './queries/waves.service';
import { WaveActionsService } from './wave-actions.service';
import { WAVES_DOCS } from './waves.docs';

const PAGE_META = { page: 1, page_size: 20, total: 1, total_pages: 1 } as const;

@AdminController('waves', ApiTag.AdminWaves)
export class WavesController {
  constructor(
    private readonly waves: WavesService,
    private readonly actions: WaveActionsService,
  ) {}

  @Get()
  @RequirePermissions(Permission.DashboardView)
  @ApiOperation({ summary: 'Волны', description: WAVES_DOCS.list })
  @ApiOkResponse({
    description: 'Страница волн.',
    standardSchema: WavePageSchema,
    example: { items: [WAVE_RESPONSE_EXAMPLE], meta: PAGE_META },
  })
  @ApiStandardErrors()
  list(
    @Query({ schema: ListWavesQuerySchema }) query: ListWavesQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<Paginated<Wave>> {
    return this.waves.list(query, admin.regionScope);
  }

  /** Объявлен раньше `:id`, иначе `next` разбирался бы как id волны. */
  @Get('next')
  @RequirePermissions(Permission.DashboardView)
  @ApiOperation({
    summary: 'Следующие волны корзин',
    description: WAVES_DOCS.nextWaves,
  })
  @ApiOkResponse({
    description: 'Превью следующих волн по корзинам.',
    standardSchema: NextWavesResponseSchema,
    example: { items: [NEXT_WAVE_EXAMPLE] },
  })
  @ApiStandardErrors()
  nextWaves(
    @Query({ schema: NextWavesQuerySchema }) query: NextWavesQuery,
  ): Promise<NextWavesResponse> {
    return this.actions
      .nextWaves(query.basket_ids)
      .then((items) => ({ items }));
  }

  @Get(':id')
  @RequirePermissions(Permission.DashboardView)
  @ApiOperation({ summary: 'Карточка волны', description: WAVES_DOCS.get })
  @ApiOkResponse({
    description: 'Волна.',
    standardSchema: WaveDetailSchema,
    example: WAVE_DETAIL_EXAMPLE,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  get(
    @Param('id', { schema: WaveIdParamSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<WaveDetail> {
    return this.waves.get(id, admin.regionScope);
  }

  @Get(':id/tasks')
  @RequirePermissions(Permission.DashboardView)
  @ApiOperation({ summary: 'Задания волны', description: WAVES_DOCS.tasks })
  @ApiOkResponse({
    description: 'Страница заданий: регион, сеть, маркет.',
    standardSchema: WaveTaskPageSchema,
    example: { items: [WAVE_TASK_EXAMPLE], meta: PAGE_META },
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  tasks(
    @Param('id', { schema: WaveIdParamSchema }) id: string,
    @Query({ schema: ListWaveTasksQuerySchema }) query: ListWaveTasksQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<Paginated<WaveTask>> {
    return this.waves.tasksOf(id, query, admin.regionScope);
  }

  @Patch(':id')
  @RequirePermissions(Permission.ReviewEdit)
  @ApiOperation({
    summary: 'Изменить срок волны',
    description: WAVES_DOCS.update,
  })
  @ApiOkResponse({
    description: 'Волна с новым сроком.',
    standardSchema: WaveDetailSchema,
    example: WAVE_DETAIL_EXAMPLE,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.WAVE_CLOSED)
  update(
    @Param('id', { schema: WaveIdParamSchema }) id: string,
    @Body({ schema: UpdateWaveRequestSchema }) body: UpdateWaveRequest,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<WaveDetail> {
    return this.actions.changeEnd(id, body.end_date, admin.regionScope, actor);
  }

  @Post(':id/close')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(Permission.ReviewEdit)
  @ApiOperation({
    summary: 'Закрыть волну досрочно',
    description: WAVES_DOCS.close,
  })
  @ApiOkResponse({
    description: 'Волна закрыта.',
    standardSchema: CloseWaveResultSchema,
    example: {
      not_collected: 2,
      auto_finished: 1,
      wave: {
        ...WAVE_DETAIL_EXAMPLE,
        status: 'closed',
        close_reason: 'manual',
      },
    },
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.WAVE_CLOSED)
  close(
    @Param('id', { schema: WaveIdParamSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<CloseWaveResult> {
    return this.actions.close(id, admin.regionScope, actor);
  }
}
