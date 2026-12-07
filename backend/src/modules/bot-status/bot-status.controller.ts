import { Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import { ApiTag } from '../../common/swagger/api-tags';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import { BOT_STATUS_DOCS } from './bot-status.docs';
import { BotStatusService } from './bot-status.service';
import { type BotStatus, BotStatusSchema } from './dto/bot-status.dto';

@AdminController('bot', ApiTag.AdminBot)
@RequirePermissions(Permission.SettingsManage)
export class BotStatusController {
  constructor(private readonly botStatus: BotStatusService) {}

  @Get('status')
  @ApiOperation({
    summary: 'Статус бота: онлайн / не в сети',
    description: BOT_STATUS_DOCS.status,
  })
  @ApiOkResponse({
    description: 'Статус бота и время последнего пульса.',
    standardSchema: BotStatusSchema,
  })
  @ApiStandardErrors()
  status(): Promise<BotStatus> {
    return this.botStatus.status();
  }
}
