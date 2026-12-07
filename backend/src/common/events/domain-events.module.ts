import { Global, Module } from '@nestjs/common';
import { DomainEventBus } from './domain-event-bus';

/** Глобальная шина доменных событий (см. `domain-events.ts`). */
@Global()
@Module({ providers: [DomainEventBus], exports: [DomainEventBus] })
export class DomainEventsModule {}
