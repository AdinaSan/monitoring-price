import { reportError } from '../../common/monitoring/error-reporting';
import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { IdempotencyService } from '../../common/idempotency/idempotency.service';
import { Clock } from '../../common/time/clock';
import { AppConfigService } from '../../config/app-config.service';
import {
  BotOutboxPublisher,
  type OutboxDrainResult,
} from '../bot-outbox/bot-outbox.publisher';
import {
  LockExpiryProcessor,
  type LockTickResult,
} from '../locks/lock-expiry.processor';
import {
  type EmailDrainResult,
  OfficeMailSender,
} from '../office-mail/office-mail.sender';
import { ExportProcessor } from '../exports/export.processor';
import { ThanksDigestScheduler } from '../bot-outbox/thanks-digest/thanks-digest.scheduler';
import { ReviewDigestScheduler } from '../office-mail/triggers/review-digest.scheduler';
import {
  type PhotoRetentionResult,
  PhotoRetentionService,
} from '../photos/photo-retention.service';

export interface CollectionTickResult {
  locks: LockTickResult;
  outbox: OutboxDrainResult;
  photos: PhotoRetentionResult;
  /** Удалено истёкших ключей идемпотентности. */
  idempotencyKeysPurged: number;
  /** Поставлено писем утренней сводки «ждут проверки». */
  reviewDigestQueued: number;
  /** Поставлено сообщений «сводка благодарностей» (19:00). */
  thanksDigestQueued: number;
  mail: EmailDrainResult;
  /** Собрано выгрузок xlsx из очереди (BE-5.10). */
  exports: number;
}

/**
 * Частый тик сбора (BE-3.03, BE-3.11), раз в `LOCKS_TICK_EVERY_MS` (1 мин): снять истёкшие
 * блокировки, отправить напоминания, выгрузить outbox бота в Redis; уборка — фото старше срока
 * хранения (BE-4.10) и истёкшие ключи идемпотентности; письма офису — сводка в 10:00 и отправка
 * outbox по SMTP (BE-4.11); выгрузки xlsx из очереди (BE-5.10). Работает без Redis
 * (блокировки снимаются, outbox ждёт), поэтому не зависит от BullMQ. Несколько инстансов —
 * безопасно: снятие блокировки и выгрузка записи идут под блокировкой строки.
 */
@Injectable()
export class CollectionTicker
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(CollectionTicker.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly locks: LockExpiryProcessor,
    private readonly outbox: BotOutboxPublisher,
    private readonly photos: PhotoRetentionService,
    private readonly idempotency: IdempotencyService,
    private readonly reviewDigest: ReviewDigestScheduler,
    private readonly thanksDigest: ThanksDigestScheduler,
    private readonly mail: OfficeMailSender,
    private readonly exports: ExportProcessor,
    private readonly config: AppConfigService,
    private readonly clock: Clock,
  ) {}

  onApplicationBootstrap(): void {
    if (!this.config.get('QUEUE_ENABLED')) {
      this.logger.warn('Collection tick disabled (QUEUE_ENABLED=false)');
      return;
    }
    this.timer = setInterval(
      () => void this.safeRun(),
      this.config.get('LOCKS_TICK_EVERY_MS'),
    );
    this.timer.unref();
  }

  onApplicationShutdown(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async run(): Promise<CollectionTickResult> {
    const now = this.clock.now();
    const locks = await this.locks.process(now);
    const outbox = await this.outbox.drain();
    const photos = await this.photos.purge(now);
    const idempotencyKeysPurged = await this.idempotency.purgeExpired();
    const reviewDigestQueued = await this.reviewDigest.run(now);
    const thanksDigestQueued = await this.thanksDigest.run(now);
    const mail = await this.mail.drain();
    const exports = await this.exports.drain();
    return {
      locks,
      outbox,
      photos,
      idempotencyKeysPurged,
      reviewDigestQueued,
      thanksDigestQueued,
      mail,
      exports,
    };
  }

  private async safeRun(): Promise<void> {
    if (this.running) {
      return;
    }
    this.running = true;
    try {
      await this.run();
    } catch (error: unknown) {
      this.logger.error({ err: error }, 'collection tick failed');
      reportError(error, { job: 'collection_tick' });
    } finally {
      this.running = false;
    }
  }
}
