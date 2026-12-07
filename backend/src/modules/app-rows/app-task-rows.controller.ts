import { Get, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AppController } from '../../common/decorators/app-controller.decorator';
import {
  ApiErrorResponse,
  ApiStandardErrors,
} from '../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { ApiTag } from '../../common/swagger/api-tags';
import { CurrentOperator } from '../app-auth/app-principal';
import type { AuthenticatedOperator } from '../app-auth/app-sessions.service';
import { APP_ROWS_DOCS } from './app-rows.docs';
import {
  APP_ROWS_IDS,
  APP_ROW_EXAMPLE,
  APP_TASK_EXAMPLE,
} from './dto/app-rows.examples';
import {
  TaskIdParamSchema,
  type TaskRowsQuery,
  TaskRowsQuerySchema,
  type TaskRowsResponse,
  TaskRowsResponseSchema,
} from './dto/task-rows.dto';
import { TaskRowsService } from './services/task-rows.service';

@AppController('tasks', ApiTag.AppRows)
export class AppTaskRowsController {
  constructor(private readonly rows: TaskRowsService) {}

  @Get(':id/rows')
  @ApiOperation({ summary: 'Строки задания', description: APP_ROWS_DOCS.list })
  @ApiOkResponse({
    description: 'Шапка задания, категории и строки по фильтрам.',
    standardSchema: TaskRowsResponseSchema,
    example: {
      task: APP_TASK_EXAMPLE,
      categories: [
        {
          id: APP_ROWS_IDS.categoryId,
          name: 'Молочные продукты',
          total: 24,
          done: 10,
        },
      ],
      rows: [APP_ROW_EXAMPLE],
    },
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  @ApiErrorResponse(ErrorCode.TASK_NOT_AVAILABLE, {
    details: { task_id: APP_ROWS_IDS.taskId },
    description:
      'Задание не назначено мне, не взято мной и не доступно для свободного выбора (выключен, другой регион, волна закрыта).',
  })
  list(
    @Param('id', { schema: TaskIdParamSchema }) id: string,
    @Query({ schema: TaskRowsQuerySchema }) query: TaskRowsQuery,
    @CurrentOperator() operator: AuthenticatedOperator,
  ): Promise<TaskRowsResponse> {
    return this.rows.list(operator.operatorId, id, query);
  }
}
