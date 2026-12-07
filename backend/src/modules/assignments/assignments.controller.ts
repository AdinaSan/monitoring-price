import { Body, Delete, Get, Param, Put, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import {
  ApiErrorResponse,
  ApiStandardErrors,
} from '../../common/decorators/api-error-responses.decorator';
import type { Paginated } from '../../common/dto/pagination.dto';
import { MarketStatus } from '../../common/enums';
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
  ASSIGNMENT_EXAMPLE,
  type DeleteStoreAssignmentQuery,
  DeleteStoreAssignmentQuerySchema,
  type ListAssignmentsQuery,
  ListAssignmentsQuerySchema,
  type PutStoreAssignmentRequest,
  PutStoreAssignmentRequestSchema,
  type PutTaskAssignmentRequest,
  PutTaskAssignmentRequestSchema,
  type StoreAssignment,
  type StoreAssignmentChange,
  StoreAssignmentChangeSchema,
  StoreAssignmentPageSchema,
  StoreIdParamSchema,
  type TaskAssignment,
  TaskAssignmentSchema,
  TaskIdParamSchema,
} from './dto/assignment.dto';
import { ASSIGNMENTS_DOCS } from './assignments.docs';
import { IneligibleReason } from './operator-eligibility';
import { StoreAssignmentsService } from './store-assignments.service';
import { TaskAssignmentsService } from './task-assignments.service';

const NOT_ELIGIBLE = ApiErrorResponse(
  ErrorCode.ASSIGNMENT_OPERATOR_NOT_ELIGIBLE,
  {
    details: {
      reason: IneligibleReason.RegionMismatch,
      region_id: '0194a1b2-0000-7000-8000-000000000001',
    },
  },
);
const TASK_OK = {
  description: 'Назначение задания.',
  standardSchema: TaskAssignmentSchema,
  example: {
    task_id: ASSIGNMENT_EXAMPLE.taskId,
    wave_id: ASSIGNMENT_EXAMPLE.waveId,
    store_id: ASSIGNMENT_EXAMPLE.storeId,
    status: MarketStatus.NotStarted,
    operator: {
      id: ASSIGNMENT_EXAMPLE.operatorId,
      full_name: 'Дилноза Юсупова',
    },
    assignment_kind: 'one_time',
    version: 2,
  },
} as const;
const TASK_CONFLICT = ApiErrorResponse(ErrorCode.TASK_ASSIGNMENT_CONFLICT, {
  details: {
    status: MarketStatus.InProgress,
    allowed: [MarketStatus.NotStarted],
  },
});

@AdminController('assignments', ApiTag.AdminAssignments)
export class AssignmentsController {
  constructor(
    private readonly stores: StoreAssignmentsService,
    private readonly tasks: TaskAssignmentsService,
  ) {}

  @Get()
  @RequirePermissions(Permission.OperatorsView)
  @ApiOperation({
    summary: 'Постоянные закрепления',
    description: ASSIGNMENTS_DOCS.list,
  })
  @ApiOkResponse({
    description: 'Страница закреплений.',
    standardSchema: StoreAssignmentPageSchema,
  })
  @ApiStandardErrors()
  list(
    @Query({ schema: ListAssignmentsQuerySchema }) query: ListAssignmentsQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<Paginated<StoreAssignment>> {
    return this.stores.list(query, admin.regionScope);
  }

  @Put('stores/:storeId')
  @RequirePermissions(Permission.OperatorsManage)
  @ApiOperation({
    summary: 'Закрепить оператора за маркетом',
    description: ASSIGNMENTS_DOCS.put,
  })
  @ApiOkResponse({
    description: 'Закрепление.',
    standardSchema: StoreAssignmentChangeSchema,
  })
  @NOT_ELIGIBLE
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  putStore(
    @Param('storeId', { schema: StoreIdParamSchema }) storeId: string,
    @Body({ schema: PutStoreAssignmentRequestSchema })
    body: PutStoreAssignmentRequest,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<StoreAssignmentChange> {
    return this.stores.put(
      storeId,
      body.operator_id,
      body.apply_to_active_waves,
      admin.regionScope,
      actor,
    );
  }

  @Delete('stores/:storeId')
  @RequirePermissions(Permission.OperatorsManage)
  @ApiOperation({
    summary: 'Снять закрепление маркета',
    description: ASSIGNMENTS_DOCS.remove,
  })
  @ApiOkResponse({
    description: 'Закрепление снято.',
    standardSchema: StoreAssignmentChangeSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  removeStore(
    @Param('storeId', { schema: StoreIdParamSchema }) storeId: string,
    @Query({ schema: DeleteStoreAssignmentQuerySchema })
    query: DeleteStoreAssignmentQuery,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<StoreAssignmentChange> {
    return this.stores.remove(
      storeId,
      query.apply_to_active_waves,
      admin.regionScope,
      actor,
    );
  }

  @Put('tasks/:taskId')
  @RequirePermissions(Permission.OperatorsManage)
  @ApiOperation({
    summary: 'Назначить на задание волны',
    description: ASSIGNMENTS_DOCS.assignTask,
  })
  @ApiOkResponse(TASK_OK)
  @NOT_ELIGIBLE
  @TASK_CONFLICT
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.WAVE_CLOSED)
  assignTask(
    @Param('taskId', { schema: TaskIdParamSchema }) taskId: string,
    @Body({ schema: PutTaskAssignmentRequestSchema })
    body: PutTaskAssignmentRequest,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<TaskAssignment> {
    return this.tasks.set(taskId, body.operator_id, admin.regionScope, actor);
  }

  @Delete('tasks/:taskId')
  @RequirePermissions(Permission.OperatorsManage)
  @ApiOperation({
    summary: 'Снять назначение с задания',
    description: ASSIGNMENTS_DOCS.unassignTask,
  })
  @ApiOkResponse(TASK_OK)
  @TASK_CONFLICT
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.WAVE_CLOSED)
  unassignTask(
    @Param('taskId', { schema: TaskIdParamSchema }) taskId: string,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<TaskAssignment> {
    return this.tasks.set(taskId, null, admin.regionScope, actor);
  }
}
