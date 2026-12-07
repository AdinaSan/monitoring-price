import { Get, Res } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiProduces } from '@nestjs/swagger';
import type { Response } from 'express';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import { ApiTag } from '../../common/swagger/api-tags';
import { AppConfigService } from '../../config/app-config.service';
import type { AdminPrincipal } from '../access/admin-principal';
import { CurrentAdmin } from '../access/decorators/current-admin.decorator';
import { SSE_CONTENT_TYPE, SseSubjectKind } from './realtime.constants';
import { REALTIME_DOCS } from './realtime-events.docs';
import { RealtimeHub } from './realtime-hub.service';
import { SseConnection } from './sse-connection';

@AdminController('events', ApiTag.AdminEvents)
export class AdminEventsController {
  constructor(
    private readonly hub: RealtimeHub,
    private readonly config: AppConfigService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Живые события (SSE)',
    description: REALTIME_DOCS.admin,
  })
  @ApiProduces(SSE_CONTENT_TYPE)
  @ApiOkResponse({ description: 'Поток событий `text/event-stream`.' })
  @ApiStandardErrors()
  stream(
    @CurrentAdmin() admin: AdminPrincipal,
    @Res() response: Response,
  ): void {
    const connection = new SseConnection(
      { kind: SseSubjectKind.Office, scope: admin.regionScope },
      response,
      this.config.get('SSE_PING_INTERVAL_MS'),
    );
    const disconnect = this.hub.register(connection);
    response.on('close', disconnect);
  }
}
