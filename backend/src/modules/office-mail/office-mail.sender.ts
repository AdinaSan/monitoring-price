import { reportError } from '../../common/monitoring/error-reporting';
import { Injectable, Logger } from '@nestjs/common';
import { addMs, Clock } from '../../common/time/clock';
import { AppConfigService } from '../../config/app-config.service';
import { EmailOutboxRepository } from './email-outbox.repository';
import { EMAIL_DRAIN_BATCH_SIZE } from './office-mail.constants';
import { MailTransport } from './transport/mail-transport';

export interface EmailDrainResult {
  sent: number;
  failed: number;
  dead: number;
}

/** Задержка перед повтором: база × 2^(попытка − 1) — 1, 2, 4, 8… минут. */
export function retryDelayMs(baseMs: number, attempts: number): number {
  return baseMs * 2 ** (attempts - 1);
}

/**
 * Отправка писем из outbox (BE-4.11), каждый частый тик. Ошибка SMTP — попытка засчитана,
 * следующая позже; после `EMAIL_MAX_ATTEMPTS` письмо помечается `dead_at` и больше не уходит.
 */
@Injectable()
export class OfficeMailSender {
  private readonly logger = new Logger(OfficeMailSender.name);

  constructor(
    private readonly outbox: EmailOutboxRepository,
    private readonly transport: MailTransport,
    private readonly config: AppConfigService,
    private readonly clock: Clock,
  ) {}

  drain(): Promise<EmailDrainResult> {
    const result: EmailDrainResult = { sent: 0, failed: 0, dead: 0 };
    const maxAttempts = this.config.get('EMAIL_MAX_ATTEMPTS');
    const baseMs = this.config.get('EMAIL_RETRY_BASE_MS');
    return this.outbox.transaction(async (tx) => {
      const now = this.clock.now();
      for (const email of await this.outbox.due(
        now,
        EMAIL_DRAIN_BATCH_SIZE,
        tx,
      )) {
        try {
          await this.transport.send({
            to: email.email,
            subject: email.subject,
            text: email.body,
          });
          await this.outbox.markSent(email.id, now, tx);
          result.sent += 1;
        } catch (error: unknown) {
          const attempts = email.attempts + 1;
          const dead = attempts >= maxAttempts;
          await this.outbox.markFailed(
            email.id,
            {
              attempts,
              error: error instanceof Error ? error.message : String(error),
              nextAttemptAt: addMs(now, retryDelayMs(baseMs, attempts)),
              deadAt: dead ? now : null,
            },
            tx,
          );
          if (dead) {
            this.logger.error(
              { err: error, id: email.id },
              'email dead after retries',
            );
            reportError(error, { job: 'office_mail', email_id: email.id });
            result.dead += 1;
          } else {
            result.failed += 1;
          }
        }
      }
      return result;
    });
  }
}
