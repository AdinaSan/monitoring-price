import { Body, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { AppController } from '../../common/decorators/app-controller.decorator';
import {
  ApiErrorResponse,
  ApiStandardErrors,
} from '../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { ApiTag } from '../../common/swagger/api-tags';
import { CurrentOperator } from '../app-auth/app-principal';
import type { AuthenticatedOperator } from '../app-auth/app-sessions.service';
import { APP_TASKS_DOCS } from './app-tasks.docs';
import { AppTasksService } from './app-tasks.service';
import {
  type AppTask,
  AppTaskIdSchema,
  type AppTaskList,
  AppTaskListSchema,
  AppTaskSchema,
  type TakeTaskRequest,
  TakeTaskRequestSchema,
} from './dto/app-task.dto';
import {
  APP_TASK_EXAMPLE,
  APP_TASK_LIST_EXAMPLE,
  APP_TASK_MINE_EXAMPLE,
} from './dto/app-task.examples';
import { TaskReleaseService } from './task-release.service';
import { TaskFinishService } from './task-finish.service';
import {
  type FinishSummary,
  FinishSummarySchema,
} from './dto/finish-summary.dto';
import { TaskTakeService } from './task-take.service';

@AppController('tasks', ApiTag.AppTasks)
export class AppTasksController {
  constructor(
    private readonly tasks: AppTasksService,
    private readonly takes: TaskTakeService,
    private readonly releases: TaskReleaseService,
    private readonly finishes: TaskFinishService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Мои задания', description: APP_TASKS_DOCS.list })
  @ApiOkResponse({
    description: 'Мои задания и свободные маркеты.',
    standardSchema: AppTaskListSchema,
    example: APP_TASK_LIST_EXAMPLE,
  })
  @ApiStandardErrors()
  list(
    @CurrentOperator() operator: AuthenticatedOperator,
  ): Promise<AppTaskList> {
    return this.tasks.list(operator.operatorId);
  }

  @Post(':id/take')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Взять маркет', description: APP_TASKS_DOCS.take })
  @ApiOkResponse({
    description: 'Маркет взят (или уже мой) — задание с блокировкой.',
    standardSchema: AppTaskSchema,
    example: APP_TASK_MINE_EXAMPLE,
  })
  @ApiErrorResponse(ErrorCode.TASK_LOCKED, {
    description: 'Маркет занят другим оператором (макет StateBusy).',
    details: {
      locked_by_name: 'Шахзод Р.',
      done: 64,
      total: 120,
      expires_at: '2026-12-14T12:40:00.000Z',
    },
  })
  @ApiErrorResponse(ErrorCode.OPERATOR_HAS_ACTIVE_TASK, {
    description:
      'У оператора уже есть маркет, `release_current = false` (макет TasksSwitch).',
    details: {
      active_task: {
        id: APP_TASK_EXAMPLE.id,
        store_name: 'Makro — Ташкент',
        done: 64,
        total: 120,
      },
    },
  })
  @ApiErrorResponse(ErrorCode.TASK_NOT_AVAILABLE, {
    description:
      'Не назначен мне и свободный выбор выключен, другой регион или маркет уже собран.',
    details: {},
  })
  @ApiErrorResponse(ErrorCode.WAVE_CLOSED, {
    description: 'Волна закрыта или срок сбора наступил.',
    details: {},
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  take(
    @Param('id', { schema: AppTaskIdSchema }) id: string,
    @Body({ schema: TakeTaskRequestSchema }) body: TakeTaskRequest,
    @CurrentOperator() operator: AuthenticatedOperator,
  ): Promise<AppTask> {
    return this.takes.take(id, operator.operatorId, body.release_current);
  }

  @Post(':id/release')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Освободить маркет',
    description: APP_TASKS_DOCS.release,
  })
  @ApiNoContentResponse({ description: 'Маркет освобождён (или уже был).' })
  @ApiErrorResponse(ErrorCode.TASK_NOT_LOCKED_BY_YOU, {
    description: 'Маркет взят другим или не брался мной.',
    details: { task_id: APP_TASK_EXAMPLE.id },
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  release(
    @Param('id', { schema: AppTaskIdSchema }) id: string,
    @CurrentOperator() operator: AuthenticatedOperator,
  ): Promise<void> {
    return this.releases.release(id, operator.operatorId);
  }

  @Post(':id/finish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Завершить сбор',
    description:
      'Завершить сбор маркета (BE-4.07, макеты FinishModal и Summary). Можно с неотмеченными строками (ТЗ §7, правило 4) — офис видит их отдельно. Маркет становится «Собрано», блокировка снимается (`finished`), в бот уходит итог. Повтор тем же оператором после успеха возвращает ту же сводку.',
  })
  @ApiOkResponse({
    description: 'Сводка сбора.',
    standardSchema: FinishSummarySchema,
  })
  @ApiErrorResponse(ErrorCode.TASK_NOT_LOCKED_BY_YOU, {
    description: 'Маркет не взят мной (истёк, освобождён, снят офисом).',
    details: { task_id: APP_TASK_EXAMPLE.id },
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  finish(
    @Param('id', { schema: AppTaskIdSchema }) id: string,
    @CurrentOperator() operator: AuthenticatedOperator,
  ): Promise<FinishSummary> {
    return this.finishes.finish(id, operator.operatorId);
  }
}
