import { Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { InternalBotController } from '../../common/decorators/app-controller.decorator';
import { ApiTag } from '../../common/swagger/api-tags';
import {
  type BotTemplates,
  BotTemplatesSchema,
} from './dto/notification-template.dto';
import { NOTIFICATION_TEMPLATES_DOCS } from './notification-templates.docs';
import { NotificationTemplatesService } from './notification-templates.service';

@InternalBotController('notification-templates', ApiTag.InternalBot)
export class BotTemplatesController {
  constructor(private readonly templates: NotificationTemplatesService) {}

  @Get()
  @ApiOperation({
    summary: 'Шаблоны уведомлений для бота',
    description: NOTIFICATION_TEMPLATES_DOCS.bot,
  })
  @ApiOkResponse({
    description: 'Действующие шаблоны Telegram и отпечаток набора.',
    standardSchema: BotTemplatesSchema,
  })
  list(): Promise<BotTemplates> {
    return this.templates.forBot();
  }
}
