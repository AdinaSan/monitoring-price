import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { BotTemplatesController } from './bot-templates.controller';
import { NotificationTemplatesController } from './notification-templates.controller';
import { NotificationTemplatesRepository } from './notification-templates.repository';
import { NotificationTemplatesService } from './notification-templates.service';

/** Шаблоны уведомлений (BE-4.09): правка в админке, выдача боту. */
@Module({
  imports: [AuditModule],
  controllers: [NotificationTemplatesController, BotTemplatesController],
  providers: [NotificationTemplatesRepository, NotificationTemplatesService],
  exports: [NotificationTemplatesService],
})
export class NotificationTemplatesModule {}
