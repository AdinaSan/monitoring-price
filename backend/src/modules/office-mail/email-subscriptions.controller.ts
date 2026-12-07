import { Body, Get, Put } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import { ApiTag } from '../../common/swagger/api-tags';
import type { AdminPrincipal } from '../access/admin-principal';
import {
  Actor,
  CurrentAdmin,
} from '../access/decorators/current-admin.decorator';
import type { ActorContext } from '../../common/http/actor-context';
import {
  type EmailSubscriptions,
  EmailSubscriptionsSchema,
  type UpdateEmailSubscriptions,
  UpdateEmailSubscriptionsSchema,
} from './dto/email-subscriptions.dto';
import { EmailSubscriptionsService } from './email-subscriptions.service';

@AdminController('me/email-subscriptions', ApiTag.AdminProfile)
export class EmailSubscriptionsController {
  constructor(private readonly subscriptions: EmailSubscriptionsService) {}

  @Get()
  @ApiOperation({
    summary: 'Мои подписки на письма',
    description:
      'Письма офису, которые сотрудник может получать по своей роли («Мой профиль»), и подписан ли он. По умолчанию подписан на все. Письма уходят на `email` профиля; без почты писем нет.',
  })
  @ApiOkResponse({
    description: 'Подписки.',
    standardSchema: EmailSubscriptionsSchema,
  })
  @ApiStandardErrors()
  get(@CurrentAdmin() admin: AdminPrincipal): Promise<EmailSubscriptions> {
    return this.subscriptions.get(admin);
  }

  @Put()
  @ApiOperation({
    summary: 'Изменить подписки на письма',
    description:
      'Включает или выключает письма; не перечисленные не меняются. Изменение пишется в журнал аудита. Письмо, недоступное по роли, — 422 `VALIDATION_FAILED` с кодом поля `not_available`.',
  })
  @ApiOkResponse({
    description: 'Подписки после изменения.',
    standardSchema: EmailSubscriptionsSchema,
  })
  @ApiStandardErrors()
  update(
    @CurrentAdmin() admin: AdminPrincipal,
    @Body({ schema: UpdateEmailSubscriptionsSchema })
    body: UpdateEmailSubscriptions,
    @Actor() actor: ActorContext,
  ): Promise<EmailSubscriptions> {
    return this.subscriptions.update(admin, body, actor);
  }
}
