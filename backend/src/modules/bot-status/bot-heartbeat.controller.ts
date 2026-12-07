import { HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiNoContentResponse, ApiOperation } from '@nestjs/swagger';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import { InternalBotController } from '../../common/decorators/app-controller.decorator';
import { ApiTag } from '../../common/swagger/api-tags';
import { BOT_STATUS_DOCS } from './bot-status.docs';
import { BotStatusService } from './bot-status.service';

@InternalBotController('heartbeat', ApiTag.InternalBot)
export class BotHeartbeatController {
  constructor(private readonly status: BotStatusService) {}

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Пульс бота (heartbeat)',
    description: BOT_STATUS_DOCS.heartbeat,
  })
  @ApiNoContentResponse({ description: 'Пульс принят.' })
  @ApiStandardErrors()
  heartbeat(): Promise<void> {
    return this.status.heartbeat();
  }
}
