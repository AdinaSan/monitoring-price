import { Delete, Get, HttpCode, HttpStatus, Param, Res } from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import type { Response } from 'express';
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
import {
  type RevokeSessionsResponse,
  RevokeSessionsResponseSchema,
  SessionIdParamSchema,
  type SessionListResponse,
  SessionListResponseSchema,
} from './dto/sessions.dto';
import { SESSION_LIST_EXAMPLE } from './dto/sessions.examples';
import { SessionCookie } from './session-cookie';
import { SessionsService } from './sessions.service';

@AdminController('me/sessions', ApiTag.AdminProfile)
export class MySessionsController {
  constructor(
    private readonly sessions: SessionsService,
    private readonly cookie: SessionCookie,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Мои активные сеансы',
    description: [
      'Действующие сеансы текущего пользователя для блока «Активные сеансы» в «Моём профиле».',
      '',
      '- Кто вызывает: любая офисная роль, только про себя.',
      '- Завершённые и истёкшие сеансы не возвращаются; текущий помечен `current: true`.',
      '- Браузер и ОС определяются по User-Agent и могут быть `null`.',
    ].join('\n'),
  })
  @ApiOkResponse({
    description: 'Сеансы.',
    standardSchema: SessionListResponseSchema,
    example: SESSION_LIST_EXAMPLE,
  })
  async list(
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<SessionListResponse> {
    return {
      items: await this.sessions.listLive(admin.userId, admin.sessionId),
    };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Завершить сеанс',
    description: [
      'Завершает один свой сеанс (например, забытый на чужом компьютере).',
      '',
      '- Кто вызывает: любая офисная роль, только для своих сеансов.',
      '- Чужой, уже завершённый или несуществующий сеанс — 404 `NOT_FOUND` (чужие id не раскрываются).',
      '- Если завершён текущий сеанс — cookie удаляется, следующий запрос получит 401.',
      '- Побочные эффекты: запись в журнал аудита (`sessions`, `session_revoke`).',
    ].join('\n'),
  })
  @ApiNoContentResponse({ description: 'Сеанс завершён.' })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  async revoke(
    @Param('id', { schema: SessionIdParamSchema }) id: string,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.sessions.revokeOwn(id, actor);
    if (id === admin.sessionId) {
      this.cookie.clear(response);
    }
  }

  @Delete()
  @ApiOperation({
    summary: 'Завершить все сеансы, кроме текущего',
    description: [
      'Кнопка «Завершить все другие сеансы»: выходит со всех устройств, кроме этого.',
      '',
      '- Кто вызывает: любая офисная роль, только для своих сеансов.',
      '- Повторный вызов безопасен: `revoked_count: 0`.',
      '- Побочные эффекты: запись в журнал аудита (`sessions`, `session_revoke_others`), если что-то завершено.',
    ].join('\n'),
  })
  @ApiOkResponse({
    description: 'Сколько сеансов завершено.',
    standardSchema: RevokeSessionsResponseSchema,
    example: { revoked_count: 2 },
  })
  async revokeOthers(
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<RevokeSessionsResponse> {
    return {
      revoked_count: await this.sessions.revokeOthers(admin.sessionId, actor),
    };
  }
}
