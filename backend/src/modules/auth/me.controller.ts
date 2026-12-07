import { Body, Get, Patch } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import type { ActorContext } from '../../common/http/actor-context';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import { ApiTag } from '../../common/swagger/api-tags';
import type { AdminPrincipal } from '../access/admin-principal';
import {
  Actor,
  CurrentAdmin,
} from '../access/decorators/current-admin.decorator';
import { ME_EXAMPLE, type Me, MeSchema } from './dto/me.dto';
import {
  type UpdateMeRequest,
  UpdateMeRequestSchema,
} from './dto/update-me.dto';
import { MeService } from './me.service';

@AdminController('me', ApiTag.AdminProfile)
export class MeController {
  constructor(private readonly me: MeService) {}

  @Get()
  @ApiOperation({
    summary: 'Текущий пользователь',
    description: [
      'Профиль, роль, регионы и права текущего сотрудника. Админка вызывает при старте и после входа.',
      '',
      '- Кто вызывает: любая офисная роль с действующей сессией.',
      '- Нет cookie — 401 `UNAUTHORIZED`, сессия истекла — 401 `SESSION_EXPIRED`: на любой 401 админка уходит на экран входа.',
      '- Роль и регионы читаются из БД на каждый запрос: изменение суперадмином действует сразу.',
      '- Запрос продлевает сессию (скользящий срок).',
    ].join('\n'),
  })
  @ApiOkResponse({
    description: 'Текущий пользователь.',
    standardSchema: MeSchema,
    example: ME_EXAMPLE,
  })
  getMe(@CurrentAdmin() admin: AdminPrincipal): Promise<Me> {
    return this.me.getMe(admin.userId, admin.regionScope);
  }

  @Patch()
  @ApiOperation({
    summary: 'Изменить свой профиль',
    description: [
      'Меняет язык интерфейса текущего сотрудника («Мой профиль»).',
      '',
      '- Кто вызывает: любая офисная роль, только про себя. ФИО, почту, роль и регионы меняет суперадмин (`PATCH /admin/users/{id}`).',
      '- `language` — `ru`, `uz` или `en`; применяется к интерфейсу и письмам. Подписки на письма — `GET/PUT /admin/me/email-subscriptions`.',
      '- Ответ — обновлённый `Me`. Если ничего не изменилось, запись в аудит не создаётся.',
      '- Побочные эффекты: запись в журнал аудита (`users`, `update`, `diff.self_service = true`).',
    ].join('\n'),
  })
  @ApiOkResponse({
    description: 'Профиль после изменения.',
    standardSchema: MeSchema,
    example: ME_EXAMPLE,
  })
  @ApiStandardErrors()
  updateMe(
    @Body({ schema: UpdateMeRequestSchema }) body: UpdateMeRequest,
    @CurrentAdmin() admin: AdminPrincipal,
    @Actor() actor: ActorContext,
  ): Promise<Me> {
    return this.me.update(body, admin.regionScope, actor);
  }
}
