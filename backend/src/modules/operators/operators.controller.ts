import { Body, Get, Param, Patch, Post, Query } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import {
  ApiErrorResponse,
  ApiStandardErrors,
} from '../../common/decorators/api-error-responses.decorator';
import type { Paginated } from '../../common/dto/pagination.dto';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { ApiTag } from '../../common/swagger/api-tags';
import {
  type AccessEvent,
  AccessEventPageSchema,
  type AccessEventsQuery,
  AccessEventsQuerySchema,
} from '../access-journal/dto/access-event.dto';
import type { AdminPrincipal } from '../access/admin-principal';
import {
  Actor,
  CurrentAdmin,
} from '../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import {
  type OperatorListItem,
  OperatorListPageSchema,
} from './dto/operator-activity.dto';
import {
  type Operator,
  OperatorSchema,
  type OperatorWithInvitation,
  OperatorWithInvitationSchema,
} from './dto/operator.dto';
import {
  type CreateOperatorRequest,
  CreateOperatorRequestSchema,
  OperatorIdParamSchema,
  type ListOperatorsQuery,
  ListOperatorsQuerySchema,
  type UpdateOperatorRequest,
  UpdateOperatorRequestSchema,
} from './dto/operator-requests.dto';
import {
  ACCESS_EVENT_PAGE_EXAMPLE,
  OPERATOR_EXAMPLE,
  OPERATOR_PAGE_EXAMPLE,
  OPERATOR_WITH_INVITATION_EXAMPLE,
} from './dto/operators.examples';
import { ApiBotLinkUnavailable } from './operators.api-docs';
import { OperatorUpdateService } from './operator-update.service';
import { OPERATORS_DOCS } from './operators.docs';
import { OperatorsService } from './operators.service';

@AdminController('operators', ApiTag.AdminOperators)
export class OperatorsController {
  constructor(
    private readonly operators: OperatorsService,
    private readonly updates: OperatorUpdateService,
  ) {}

  @Get()
  @RequirePermissions(Permission.OperatorsView)
  @ApiOperation({ summary: 'Операторы', description: OPERATORS_DOCS.list })
  @ApiOkResponse({
    description: 'Страница операторов.',
    standardSchema: OperatorListPageSchema,
    example: OPERATOR_PAGE_EXAMPLE,
  })
  @ApiStandardErrors()
  list(
    @Query({ schema: ListOperatorsQuerySchema }) query: ListOperatorsQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<Paginated<OperatorListItem>> {
    return this.operators.list(query, admin.regionScope);
  }

  @Get(':id')
  @RequirePermissions(Permission.OperatorsView)
  @ApiOperation({
    summary: 'Карточка оператора',
    description: OPERATORS_DOCS.get,
  })
  @ApiOkResponse({
    description: 'Оператор.',
    standardSchema: OperatorSchema,
    example: OPERATOR_EXAMPLE,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  get(
    @Param('id', { schema: OperatorIdParamSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<Operator> {
    return this.operators.get(id, admin.regionScope);
  }

  @Post()
  @RequirePermissions(Permission.OperatorsManage)
  @ApiOperation({
    summary: 'Создать оператора',
    description: OPERATORS_DOCS.create,
  })
  @ApiCreatedResponse({
    description:
      'Оператор создан; `invitation.link` — ссылка-приглашение (показывается один раз).',
    standardSchema: OperatorWithInvitationSchema,
    example: OPERATOR_WITH_INVITATION_EXAMPLE,
  })
  @ApiErrorResponse(ErrorCode.OPERATOR_PHONE_TAKEN, {
    description:
      'Телефон уже есть у другого оператора или сотрудника (среди неархивных). `details.field = phone`.',
    details: { field: 'phone' },
  })
  @ApiErrorResponse(ErrorCode.INVITATION_ALREADY_ACTIVE, {
    description:
      'На этот номер уже есть действующее приглашение (гонка параллельных запросов). `details.field = phone`.',
    details: { field: 'phone' },
  })
  @ApiBotLinkUnavailable()
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  create(
    @Body({ schema: CreateOperatorRequestSchema }) body: CreateOperatorRequest,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<OperatorWithInvitation> {
    return this.operators.create(body, admin.regionScope, actor);
  }

  @Patch(':id')
  @RequirePermissions(Permission.OperatorsManage)
  @ApiOperation({
    summary: 'Изменить оператора',
    description: OPERATORS_DOCS.update,
  })
  @ApiOkResponse({
    description: 'Оператор после изменения.',
    standardSchema: OperatorSchema,
    example: OPERATOR_EXAMPLE,
  })
  @ApiErrorResponse(ErrorCode.OPERATOR_PHONE_TAKEN, {
    description:
      'Телефон уже есть у другого оператора или сотрудника (среди неархивных). `details.field = phone`.',
    details: { field: 'phone' },
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  update(
    @Param('id', { schema: OperatorIdParamSchema }) id: string,
    @Body({ schema: UpdateOperatorRequestSchema }) body: UpdateOperatorRequest,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<Operator> {
    return this.updates.update(id, body, admin.regionScope, actor);
  }

  @Get(':id/access-events')
  @RequirePermissions(Permission.OperatorsView)
  @ApiOperation({
    summary: 'Журнал доступа оператора',
    description: OPERATORS_DOCS.accessEvents,
  })
  @ApiOkResponse({
    description: 'Страница журнала, новые записи первыми.',
    standardSchema: AccessEventPageSchema,
    example: ACCESS_EVENT_PAGE_EXAMPLE,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  accessEvents(
    @Param('id', { schema: OperatorIdParamSchema }) id: string,
    @Query({ schema: AccessEventsQuerySchema }) query: AccessEventsQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<Paginated<AccessEvent>> {
    return this.operators.accessEvents(id, query, admin.regionScope);
  }
}
