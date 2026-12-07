import { Injectable } from '@nestjs/common';
import type { Locale } from '../../common/constants/locale.constants';
import { NotificationChannel } from '../../common/enums';
import { Clock } from '../../common/time/clock';
import type { DbExecutor } from '../../database/database.types';
import { NotificationTemplatesService } from '../notification-templates/notification-templates.service';
import { renderTemplate } from '../notification-templates/template-render';
import { EmailOutboxRepository } from './email-outbox.repository';
import type { OfficeEmailEvent } from './office-mail.constants';
import {
  OfficeRecipientsRepository,
  type RecipientScope,
} from './office-recipients.repository';

export interface OfficeEmailRequest {
  event: OfficeEmailEvent;
  scope: RecipientScope;
  /** Объект события (`<волна>:<регион>`, `<приглашение>:<telegram_id>`): одно письмо на получателя. */
  objectKey: string;
  /** Значения переменных шаблона на языке получателя. */
  values: (locale: Locale) => Readonly<Record<string, string>>;
}

/**
 * Ставит письма офису в outbox (BE-4.11): шаблон канала `email` (выключен — писем нет),
 * получатели по праву и региону, тема и текст на языке получателя. Можно вызывать внутри
 * транзакции события — письмо появится только вместе с ним.
 */
@Injectable()
export class OfficeMailEnqueuer {
  constructor(
    private readonly templates: NotificationTemplatesService,
    private readonly recipients: OfficeRecipientsRepository,
    private readonly outbox: EmailOutboxRepository,
    private readonly clock: Clock,
  ) {}

  async enqueue(
    request: OfficeEmailRequest,
    executor?: DbExecutor,
  ): Promise<number> {
    const template = await this.templates.template(
      NotificationChannel.Email,
      request.event,
      executor,
    );
    if (template === null || !template.is_enabled) return 0;
    const recipients = await this.recipients.find(
      request.event,
      request.scope,
      executor,
    );
    const now = this.clock.now();
    return this.outbox.insert(
      recipients.map((recipient) => {
        const values = request.values(recipient.locale);
        return {
          event: request.event,
          userId: recipient.id,
          dedupKey: `${request.event}:${request.objectKey}:${recipient.id}`,
          email: recipient.email,
          language: recipient.locale,
          subject: renderTemplate(
            template.subject?.[recipient.locale] ?? '',
            values,
          ),
          body: renderTemplate(template.body[recipient.locale], values),
          nextAttemptAt: now,
        };
      }),
      executor,
    );
  }
}
