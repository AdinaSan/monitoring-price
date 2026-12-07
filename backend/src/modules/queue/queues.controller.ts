import { Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import {
  ApiErrorResponse,
  ApiStandardErrors,
} from '../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { ApiTag } from '../../common/swagger/api-tags';
import { Actor } from '../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import {
  type SchedulerTickResult,
  SchedulerTickResultSchema,
} from '../waves/scheduler/scheduler-tick.dto';
import {
  JobIdParamSchema,
  QueueNameParamSchema,
  type QueuesOverview,
  QueuesOverviewSchema,
} from './dto/queue.dto';
import { type QueueName, QueueState } from './queue.constants';
import { QUEUES_DOCS } from './queues.docs';
import { QueuesService } from './queues.service';

@AdminController('queues', ApiTag.AdminQueues)
@RequirePermissions(Permission.SettingsManage)
export class QueuesController {
  constructor(private readonly queues: QueuesService) {}

  @Get()
  @ApiOperation({
    summary: 'Фоновые задачи',
    description: QUEUES_DOCS.overview,
  })
  @ApiOkResponse({
    description: 'Состояние очередей.',
    standardSchema: QueuesOverviewSchema,
    example: {
      state: QueueState.Running,
      tick_every_ms: 300000,
      queues: [
        {
          name: 'scheduler',
          counts: {
            waiting: 0,
            active: 0,
            delayed: 1,
            completed: 100,
            failed: 0,
            prioritized: 0,
          },
          schedulers: [
            {
              id: 'scheduler-tick',
              every_ms: 300000,
              next_at: '2026-12-07T00:10:00.000Z',
            },
          ],
          failed_jobs: [],
        },
      ],
    },
  })
  @ApiStandardErrors()
  overview(): Promise<QueuesOverview> {
    return this.queues.overview();
  }

  @Post('scheduler/run')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Запустить тик планировщика',
    description: QUEUES_DOCS.run,
  })
  @ApiOkResponse({
    description: 'Итог тика.',
    standardSchema: SchedulerTickResultSchema,
    example: {
      at: '2026-12-06T19:05:00.000Z',
      created: [
        {
          basket_code: 'KVI',
          wave_id: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5d01',
          iso_year: 2026,
          number: 50,
          tasks: 7,
          rows: 2422,
        },
      ],
      skipped: [],
      closed: [],
      failed: [],
    },
  })
  @ApiStandardErrors()
  run(@Actor() actor: ActorContext): Promise<SchedulerTickResult> {
    return this.queues.runTick(actor);
  }

  @Post(':name/jobs/:id/retry')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Повторить упавшую задачу',
    description: QUEUES_DOCS.retry,
  })
  @ApiNoContentResponse({ description: 'Задача поставлена в очередь заново.' })
  @ApiErrorResponse(ErrorCode.SERVICE_UNAVAILABLE, {
    description:
      'Очереди не запущены: `details.reason` — `redis_unavailable` или `disabled`.',
    details: { reason: QueueState.RedisUnavailable },
  })
  @ApiErrorResponse(ErrorCode.QUEUE_JOB_NOT_FAILED, {
    details: { state: 'completed' },
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  retry(
    @Param('name', { schema: QueueNameParamSchema }) name: QueueName,
    @Param('id', { schema: JobIdParamSchema }) id: string,
    @Actor() actor: ActorContext,
  ): Promise<void> {
    return this.queues.retry(name, id, actor);
  }
}
