import { Module } from '@nestjs/common';
import { AdminEventsController } from './admin-events.controller';
import { AppEventsController } from './app-events.controller';
import { RealtimeAudienceRepository } from './realtime-audience.repository';
import { RealtimeEnvelopeFactory } from './realtime-envelope.factory';
import { RealtimeHub } from './realtime-hub.service';

/** Живые события SSE (BE-3.10): `/app/events`, `/admin/events`; контракт realtime-events.md. */
@Module({
  controllers: [AppEventsController, AdminEventsController],
  providers: [RealtimeAudienceRepository, RealtimeEnvelopeFactory, RealtimeHub],
  exports: [RealtimeHub],
})
export class RealtimeModule {}
