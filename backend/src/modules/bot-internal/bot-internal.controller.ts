import {
  Body,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { InternalBotController } from '../../common/decorators/app-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import { Locale } from '../../common/constants/locale.constants';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { ApiTag } from '../../common/swagger/api-tags';
import { BotActivationService } from './bot-activation.service';
import {
  ActivationStatus,
  BotInvitationStatus,
  BotUserState,
} from './bot-internal.enums';
import { BOT_INTERNAL_DOCS } from './bot-internal.docs';
import { BotUsersService } from './bot-users.service';
import {
  type ActivationRequest,
  ActivationRequestSchema,
  type ActivationResult,
  ActivationResultSchema,
  type BotLanguageUpdate,
  BotLanguageUpdateSchema,
  type BotUserStatus,
  BotUserStatusSchema,
  type InvitationCheck,
  InvitationCheckSchema,
  InvitationTokenParamSchema,
  TelegramIdParamSchema,
} from './dto/bot-internal.dto';

const OPERATOR_NAME = 'Дилноза Юсупова';
const TELEGRAM_ID = 123456789;

@InternalBotController('', ApiTag.InternalBot)
export class BotInternalController {
  constructor(
    private readonly users: BotUsersService,
    private readonly activation: BotActivationService,
  ) {}

  @Get('invitations/:token')
  @ApiOperation({
    summary: 'Проверить ссылку-приглашение',
    description: BOT_INTERNAL_DOCS.checkInvitation,
  })
  @ApiOkResponse({
    description: 'Состояние ссылки.',
    standardSchema: InvitationCheckSchema,
    example: {
      status: BotInvitationStatus.Valid,
      operator_name: OPERATOR_NAME,
      ttl_hours: 72,
    },
  })
  @ApiStandardErrors()
  checkInvitation(
    @Param('token', { schema: InvitationTokenParamSchema }) token: string,
  ): Promise<InvitationCheck> {
    return this.users.checkInvitation(token);
  }

  @Post('activate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Активировать оператора по номеру',
    description: BOT_INTERNAL_DOCS.activate,
  })
  @ApiOkResponse({
    description: 'Итог активации (бизнес-исход).',
    standardSchema: ActivationResultSchema,
    example: {
      status: ActivationStatus.Activated,
      operator_name: OPERATOR_NAME,
      wave: 45,
      language: Locale.Ru,
    },
  })
  @ApiStandardErrors()
  activate(
    @Body({ schema: ActivationRequestSchema }) body: ActivationRequest,
  ): Promise<ActivationResult> {
    return this.activation.activate(body);
  }

  @Get('users/:telegram_id')
  @ApiOperation({
    summary: 'Статус Telegram-аккаунта',
    description: BOT_INTERNAL_DOCS.userStatus,
  })
  @ApiOkResponse({
    description: 'Статус аккаунта (для неизвестного — `unknown`).',
    standardSchema: BotUserStatusSchema,
    example: {
      telegram_id: TELEGRAM_ID,
      state: BotUserState.Active,
      operator_name: OPERATOR_NAME,
      language: Locale.Ru,
    },
  })
  @ApiStandardErrors()
  userStatus(
    @Param('telegram_id', { schema: TelegramIdParamSchema }) telegramId: number,
  ): Promise<BotUserStatus> {
    return this.users.userStatus(telegramId);
  }

  @Put('users/:telegram_id/language')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Сохранить язык пользователя',
    description: BOT_INTERNAL_DOCS.saveLanguage,
  })
  @ApiNoContentResponse({ description: 'Язык сохранён.' })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  async saveLanguage(
    @Param('telegram_id', { schema: TelegramIdParamSchema }) telegramId: number,
    @Body({ schema: BotLanguageUpdateSchema }) body: BotLanguageUpdate,
  ): Promise<void> {
    await this.users.saveLanguage(telegramId, body.language);
  }
}
