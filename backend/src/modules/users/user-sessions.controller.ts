import { Delete, Get, HttpCode, HttpStatus, Param } from '@nestjs/common';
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
  type RevokeSessionsResponse,
  RevokeSessionsResponseSchema,
  SessionIdParamSchema,
  type SessionListResponse,
  SessionListResponseSchema,
} from '../sessions/dto/sessions.dto';
import { SESSION_LIST_EXAMPLE } from '../sessions/dto/sessions.examples';
import { UserSessionsService } from '../sessions/user-sessions.service';
import { UserIdParamSchema } from './dto/user-requests.dto';
import { UsersService } from './users.service';

const WHO =
  '- Кто вызывает: суперадмин (`users.manage`), карточка сотрудника на экране «Роли».';

@AdminController('users/:id/sessions', ApiTag.AdminUsers)
@RequirePermissions(Permission.UsersManage)
export class UserSessionsController {
  constructor(
    private readonly users: UsersService,
    private readonly sessions: UserSessionsService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Сеансы сотрудника',
    description: [
      'Действующие сеансы админки выбранного сотрудника.',
      '',
      WHO,
      '- Завершённые и истёкшие сеансы не возвращаются; `current` равно `true`, только если это сеанс самого вызывающего.',
      '- Оператор или несуществующий id — 404 `NOT_FOUND`.',
    ].join('\n'),
  })
  @ApiOkResponse({
    description: 'Сеансы сотрудника.',
    standardSchema: SessionListResponseSchema,
    example: SESSION_LIST_EXAMPLE,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  async list(
    @Param('id', { schema: UserIdParamSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<SessionListResponse> {
    await this.users.requireUser(id);
    return { items: await this.sessions.list(id, admin.sessionId) };
  }

  @Delete()
  @ApiOperation({
    summary: 'Завершить все сеансы сотрудника',
    description: [
      'Принудительно завершает все действующие сеансы сотрудника (потерян телефон, увольнение).',
      '',
      WHO,
      '- Сотрудник сможет войти заново, если доступ не отключён; для запрета доступа отключите учётную запись (`PATCH /admin/users/{id}`).',
      '- Если среди них сеанс самого вызывающего, он тоже завершается.',
      '- Повтор безопасен: `revoked_count: 0`.',
      '- Побочные эффекты: запись в аудит (`sessions`, `session_revoke_all`), если что-то завершено.',
    ].join('\n'),
  })
  @ApiOkResponse({
    description: 'Сколько сеансов завершено.',
    standardSchema: RevokeSessionsResponseSchema,
    example: { revoked_count: 2 },
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  async revokeAll(
    @Param('id', { schema: UserIdParamSchema }) id: string,
    @Actor() actor: ActorContext,
  ): Promise<RevokeSessionsResponse> {
    await this.users.requireUser(id);
    return { revoked_count: await this.sessions.revokeAll(id, actor) };
  }

  @Delete(':sessionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Завершить сеанс сотрудника',
    description: [
      'Завершает один сеанс сотрудника.',
      '',
      WHO,
      '- Сеанс другого сотрудника, уже завершённый или несуществующий — 404 `NOT_FOUND`.',
      '- Побочные эффекты: запись в аудит (`sessions`, `session_revoke`, `diff.by_admin = true`).',
    ].join('\n'),
  })
  @ApiNoContentResponse({ description: 'Сеанс завершён.' })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  async revokeOne(
    @Param('id', { schema: UserIdParamSchema }) id: string,
    @Param('sessionId', { schema: SessionIdParamSchema }) sessionId: string,
    @Actor() actor: ActorContext,
  ): Promise<void> {
    await this.users.requireUser(id);
    await this.sessions.revokeOne(id, sessionId, actor);
  }
}
