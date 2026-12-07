import { reportError } from '../../common/monitoring/error-reporting';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { Clock } from '../../common/time/clock';
import { AppConfigService } from '../../config/app-config.service';
import { REDIS_CLIENT } from '../../redis/redis.constants';
import {
  OUTBOX_DEAD_REASON,
  OUTBOX_DRAIN_BATCH_SIZE,
} from './bot-outbox.constants';
import {
  BotOutboxRepository,
  type PendingOutboxRecord,
} from './bot-outbox.repository';

const REDIS_READY = 'ready';
const STREAM_AUTO_ID = '*';

export interface OutboxDrainResult {
  /** Redis недоступен — выгрузка отложена до следующего тика. */
  redisUnavailable: boolean;
  published: number;
  failed: number;
  dead: number;
}

function streamFields(record: PendingOutboxRecord): string[] {
  return [
    'id',
    record.id,
    'type',
    record.type,
    'telegram_id',
    String(record.telegramId),
    'language',
    record.language,
    'payload',
    JSON.stringify(record.payload),
    'created_at',
    record.createdAt.toISOString(),
  ];
}

/**
 * Выгрузка outbox из БД в Redis Streams (BE-3.11): `XADD BOT_OUTBOX_STREAM`. Пока Redis
 * недоступен, записи ждут в БД. Ошибка XADD — попытка засчитана; после
 * `BOT_OUTBOX_MAX_ATTEMPTS` запись уходит в `BOT_OUTBOX_DEAD_STREAM` (если можно) и
 * помечается `dead_at`. Бот отбрасывает повтор по `id`, поэтому редкий дубль безопасен.
 */
@Injectable()
export class BotOutboxPublisher {
  private readonly logger = new Logger(BotOutboxPublisher.name);

  constructor(
    private readonly repository: BotOutboxRepository,
    private readonly config: AppConfigService,
    private readonly clock: Clock,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  async drain(): Promise<OutboxDrainResult> {
    const result: OutboxDrainResult = {
      redisUnavailable: this.redis.status !== REDIS_READY,
      published: 0,
      failed: 0,
      dead: 0,
    };
    if (result.redisUnavailable) {
      return result;
    }
    const maxAttempts = this.config.get('BOT_OUTBOX_MAX_ATTEMPTS');
    await this.repository.transaction(async (tx) => {
      const records = await this.repository.pending(
        OUTBOX_DRAIN_BATCH_SIZE,
        tx,
      );
      for (const record of records) {
        const now = this.clock.now();
        try {
          const entryId = await this.redis.xadd(
            this.config.get('BOT_OUTBOX_STREAM'),
            STREAM_AUTO_ID,
            ...streamFields(record),
          );
          await this.repository.markPublished(
            record.id,
            entryId ?? '',
            now,
            tx,
          );
          result.published += 1;
        } catch (error: unknown) {
          const message =
            error instanceof Error ? error.message : String(error);
          const dead = record.attempts + 1 >= maxAttempts;
          if (dead) {
            await this.toDeadLetter(record, message);
            result.dead += 1;
          } else {
            result.failed += 1;
          }
          await this.repository.markFailed(
            record.id,
            message,
            dead ? now : null,
            tx,
          );
        }
      }
    });
    return result;
  }

  private async toDeadLetter(record: PendingOutboxRecord, error: string) {
    try {
      await this.redis.xadd(
        this.config.get('BOT_OUTBOX_DEAD_STREAM'),
        STREAM_AUTO_ID,
        ...streamFields(record),
        'reason',
        OUTBOX_DEAD_REASON,
        'error',
        error,
      );
    } catch (deadError: unknown) {
      this.logger.error(
        { err: deadError, id: record.id },
        'outbox dead-letter failed',
      );
      reportError(deadError, { job: 'bot_outbox', outbox_id: record.id });
    }
  }
}
