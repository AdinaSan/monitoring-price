import { Module } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { NotificationTemplatesModule } from '../notification-templates/notification-templates.module';
import { AdminLinks } from './admin-links';
import { EmailOutboxRepository } from './email-outbox.repository';
import { EmailSubscriptionsController } from './email-subscriptions.controller';
import { EmailSubscriptionsService } from './email-subscriptions.service';
import { OfficeMailEnqueuer } from './office-mail.enqueuer';
import { OfficeMailSender } from './office-mail.sender';
import { OfficeRecipientsRepository } from './office-recipients.repository';
import { MailTransport } from './transport/mail-transport';
import { SmtpMailTransport } from './transport/smtp-mail-transport';
import { LoginDeniedNotifier } from './triggers/login-denied.notifier';
import { ReviewBacklogRepository } from './triggers/review-backlog.repository';
import { ReviewDigestScheduler } from './triggers/review-digest.scheduler';
import { WaveCollectedNotifier } from './triggers/wave-collected.notifier';
import { WaveProgressRepository } from './triggers/wave-progress.repository';

/**
 * Письма офису (BE-4.11; Q-05): outbox, SMTP с повторами, личные подписки и поводы —
 * отказ оператору во входе, волна собрана, утренняя сводка «ждут проверки»; «выгрузка готова» —
 * с экспортом (BE-5.10).
 */
@Module({
  imports: [NotificationTemplatesModule],
  controllers: [EmailSubscriptionsController],
  providers: [
    {
      provide: MailTransport,
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) =>
        new SmtpMailTransport({
          host: config.get('SMTP_HOST'),
          port: config.get('SMTP_PORT'),
          secure: config.get('SMTP_SECURE'),
          user: config.get('SMTP_USER'),
          password: config.get('SMTP_PASSWORD'),
          from: config.get('SMTP_FROM'),
        }),
    },
    AdminLinks,
    EmailOutboxRepository,
    OfficeRecipientsRepository,
    OfficeMailEnqueuer,
    OfficeMailSender,
    EmailSubscriptionsService,
    LoginDeniedNotifier,
    WaveProgressRepository,
    WaveCollectedNotifier,
    ReviewBacklogRepository,
    ReviewDigestScheduler,
  ],
  exports: [
    OfficeMailEnqueuer,
    OfficeMailSender,
    LoginDeniedNotifier,
    ReviewDigestScheduler,
    AdminLinks,
  ],
})
export class OfficeMailModule {}
