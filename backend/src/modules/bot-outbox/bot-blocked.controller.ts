import { Delete, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiNoContentResponse, ApiOperation } from '@nestjs/swagger';
import { InternalBotController } from '../../common/decorators/app-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { ApiTag } from '../../common/swagger/api-tags';
import { Clock } from '../../common/time/clock';
import { TelegramIdParamSchema } from '../bot-internal/dto/bot-internal.dto';
import { BotOutboxRepository } from './bot-outbox.repository';

const BLOCKED_DOCS = {
  block:
    'Бот получил от Telegram 403 «bot was blocked by the user» (BOT-3.02). Бэкенд помечает пользователя (`users.bot_blocked_at`) и не ставит ему уведомления в outbox, пока отметка не снята. Повтор безопасен. 404 — Telegram-аккаунт не привязан ни к одному пользователю (бот считает это успехом).',
  unblock:
    'Пользователь снова написал боту (`/start`) — снять отметку «бот заблокирован», уведомления снова идут. Повтор безопасен; 404 — аккаунт не привязан.',
} as const;

@InternalBotController('users', ApiTag.InternalBot)
export class BotBlockedController {
  constructor(
    private readonly repository: BotOutboxRepository,
    private readonly clock: Clock,
  ) {}

  @Post(':telegramId/blocked')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Бот заблокирован пользователем',
    description: BLOCKED_DOCS.block,
  })
  @ApiNoContentResponse({ description: 'Отметка поставлена.' })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  async block(
    @Param('telegramId', { schema: TelegramIdParamSchema }) telegramId: number,
  ): Promise<void> {
    await this.mark(telegramId, this.clock.now());
  }

  @Delete(':telegramId/blocked')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Бот снова доступен пользователю',
    description: BLOCKED_DOCS.unblock,
  })
  @ApiNoContentResponse({ description: 'Отметка снята.' })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  async unblock(
    @Param('telegramId', { schema: TelegramIdParamSchema }) telegramId: number,
  ): Promise<void> {
    await this.mark(telegramId, null);
  }

  private async mark(telegramId: number, at: Date | null): Promise<void> {
    if (!(await this.repository.setBotBlocked(telegramId, at))) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
  }
}
