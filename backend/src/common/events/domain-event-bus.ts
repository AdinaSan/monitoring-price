import { Injectable, Logger } from '@nestjs/common';
import type { DomainEvent } from './domain-events';

export type DomainEventHandler = (event: DomainEvent) => void | Promise<void>;

/**
 * Шина доменных событий внутри процесса. Издатель вызывает `publish` после коммита;
 * ошибка одного подписчика не мешает другим и не ломает запрос издателя.
 * Межпроцессная доставка (несколько инстансов) — задача подписчиков (Redis pub/sub в SSE, Redis Streams в outbox).
 */
@Injectable()
export class DomainEventBus {
  private readonly logger = new Logger(DomainEventBus.name);
  private readonly handlers = new Set<DomainEventHandler>();

  /** Подписка; возвращает функцию отписки. */
  subscribe(handler: DomainEventHandler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  /** Публикация после коммита; ждёт всех подписчиков, ошибки только логирует. */
  async publish(...events: readonly DomainEvent[]): Promise<void> {
    for (const event of events) {
      const deliveries = [...this.handlers].map((handler) =>
        Promise.resolve().then(() => handler(event)),
      );
      const results = await Promise.allSettled(deliveries);
      for (const result of results) {
        if (result.status === 'rejected') {
          const reason: unknown = result.reason;
          this.logger.error(
            { err: reason, type: event.type },
            'domain event handler failed',
          );
        }
      }
    }
  }
}
