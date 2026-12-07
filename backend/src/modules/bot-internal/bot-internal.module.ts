import { Module } from '@nestjs/common';
import { AccessJournalModule } from '../access-journal/access-journal.module';
import { InvitationsModule } from '../invitations/invitations.module';
import { OfficeMailModule } from '../office-mail/office-mail.module';
import { BotActivationService } from './bot-activation.service';
import { BotInternalController } from './bot-internal.controller';
import { BotInternalRepository } from './bot-internal.repository';
import { BotUsersService } from './bot-users.service';

/**
 * Внутренний API для Telegram-бота (BE-1.12, контракт bot/docs/internal-api.md):
 * `/api/v1/internal/bot`, сервисный токен; бизнес-логика входа оператора — здесь, бот только вызывает.
 */
@Module({
  imports: [AccessJournalModule, InvitationsModule, OfficeMailModule],
  controllers: [BotInternalController],
  providers: [BotInternalRepository, BotUsersService, BotActivationService],
})
export class BotInternalModule {}
