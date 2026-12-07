import { randomUUID } from 'node:crypto';
import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import type { Redis } from 'ioredis';
import { DomainEventBus } from '../../common/events/domain-event-bus';
import type { DomainEvent } from '../../common/events/domain-events';
import { AppConfigService } from '../../config/app-config.service';
import { REDIS_CLIENT } from '../../redis/redis.constants';
import { RealtimeEnvelopeFactory } from './realtime-envelope.factory';
import {
  PubSubMessageSchema,
  type RealtimeEnvelope,
} from './realtime-envelope';
import { canReceive } from './realtime-filter';
import type { SseConnection } from './sse-connection';

const REDIS_READY = 'ready';

/**
 * Раздача событий SSE (BE-3.10). Доменное событие → конверт с адресатами (один запрос в БД
 * на инстансе-источнике) → своим соединениям сразу; другим инстансам — через Redis pub/sub
 * (`REALTIME_PUBSUB_*`). Без Redis работает в пределах процесса. Свои сообщения из канала
 * не дублируются (`origin`).
 */
@Injectable()
export class RealtimeHub implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RealtimeHub.name);
  private readonly connections = new Set<SseConnection>();
  private readonly origin = randomUUID();
  private subscriber: Redis | null = null;
  private unsubscribe: (() => void) | null = null;

  constructor(
    private readonly bus: DomainEventBus,
    private readonly factory: RealtimeEnvelopeFactory,
    private readonly config: AppConfigService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  onModuleInit(): void {
    this.unsubscribe = this.bus.subscribe((event) => this.onDomainEvent(event));
    if (this.config.get('REALTIME_PUBSUB_ENABLED')) {
      void this.startBridge();
    }
  }

  async onModuleDestroy(): Promise<void> {
    this.unsubscribe?.();
    for (const connection of this.connections) {
      connection.close();
    }
    this.connections.clear();
    if (this.subscriber !== null) {
      this.subscriber.disconnect();
    }
    await Promise.resolve();
  }

  /** Подключить соединение; возвращает функцию отключения. */
  register(connection: SseConnection): () => void {
    this.connections.add(connection);
    return () => {
      this.connections.delete(connection);
      connection.close();
    };
  }

  get connectionCount(): number {
    return this.connections.size;
  }

  private async onDomainEvent(event: DomainEvent): Promise<void> {
    const envelope = await this.factory.fromDomainEvent(event);
    if (envelope === null) {
      return;
    }
    this.deliver(envelope);
    if (this.subscriber !== null && this.redis.status === REDIS_READY) {
      const message = JSON.stringify({ origin: this.origin, envelope });
      await this.redis.publish(
        this.config.get('REALTIME_PUBSUB_CHANNEL'),
        message,
      );
    }
  }

  private deliver(envelope: RealtimeEnvelope): void {
    for (const connection of this.connections) {
      if (canReceive(connection.subject, envelope)) {
        connection.send(envelope);
      }
    }
  }

  private async startBridge(): Promise<void> {
    const subscriber = this.redis.duplicate();
    subscriber.on('error', (error: unknown) => {
      this.logger.warn({ err: error }, 'realtime pub/sub unavailable');
    });
    subscriber.on('message', (_channel: string, raw: string) => {
      this.onBridgeMessage(raw);
    });
    try {
      await subscriber.subscribe(this.config.get('REALTIME_PUBSUB_CHANNEL'));
      this.subscriber = subscriber;
    } catch (error: unknown) {
      this.logger.warn(
        { err: error },
        'realtime pub/sub disabled: Redis unavailable',
      );
      subscriber.disconnect();
    }
  }

  private onBridgeMessage(raw: string): void {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return;
    }
    const message = PubSubMessageSchema.safeParse(parsed);
    if (message.success && message.data.origin !== this.origin) {
      this.deliver(message.data.envelope);
    }
  }
}
