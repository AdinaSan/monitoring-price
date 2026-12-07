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
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { ApiTag } from '../../common/swagger/api-tags';
import { Actor } from '../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import {
  type NotificationTemplate,
  NotificationTemplateListSchema,
  NotificationTemplateSchema,
  type TemplateKey,
  TemplateKeyParamsSchema,
  TemplateChannelQuerySchema,
  type UpdateNotificationTemplate,
  UpdateNotificationTemplateSchema,
} from './dto/notification-template.dto';
import { NOTIFICATION_TEMPLATES_DOCS } from './notification-templates.docs';
import { NotificationTemplatesService } from './notification-templates.service';

@AdminController('notification-templates', ApiTag.AdminNotifications)
@RequirePermissions(Permission.SettingsManage)
export class NotificationTemplatesController {
  constructor(private readonly templates: NotificationTemplatesService) {}

  @Get()
  @ApiOperation({
    summary: 'Шаблоны уведомлений',
    description: NOTIFICATION_TEMPLATES_DOCS.list,
  })
  @ApiOkResponse({
    description: 'Шаблоны канала.',
    standardSchema: NotificationTemplateListSchema,
  })
  @ApiStandardErrors()
  async list(
    @Query({ schema: TemplateChannelQuerySchema })
    query: {
      channel: TemplateKey['channel'];
    },
  ): Promise<{ items: NotificationTemplate[] }> {
    return { items: await this.templates.list(query.channel) };
  }

  @Patch(':channel/:event')
  @ApiOperation({
    summary: 'Изменить шаблон',
    description: NOTIFICATION_TEMPLATES_DOCS.update,
  })
  @ApiOkResponse({
    description: 'Шаблон после изменения.',
    standardSchema: NotificationTemplateSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  update(
    @Param({ schema: TemplateKeyParamsSchema }) key: TemplateKey,
    @Body({ schema: UpdateNotificationTemplateSchema })
    body: UpdateNotificationTemplate,
    @Actor() actor: ActorContext,
  ): Promise<NotificationTemplate> {
    return this.templates.update(key, body, actor);
  }

  @Post(':channel/:event/reset')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Вернуть текст по умолчанию',
    description: NOTIFICATION_TEMPLATES_DOCS.reset,
  })
  @ApiOkResponse({
    description: 'Шаблон с текстами по умолчанию.',
    standardSchema: NotificationTemplateSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  reset(
    @Param({ schema: TemplateKeyParamsSchema }) key: TemplateKey,
    @Actor() actor: ActorContext,
  ): Promise<NotificationTemplate> {
    return this.templates.reset(key, actor);
  }
}
