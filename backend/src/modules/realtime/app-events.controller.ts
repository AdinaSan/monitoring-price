import { Get, Res } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiProduces } from '@nestjs/swagger';
import type { Response } from 'express';
import { AppController } from '../../common/decorators/app-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import { ApiTag } from '../../common/swagger/api-tags';
import { AppConfigService } from '../../config/app-config.service';
import { CurrentOperator } from '../app-auth/app-principal';
import type { AuthenticatedOperator } from '../app-auth/app-sessions.service';
import { RealtimeAudienceRepository } from './realtime-audience.repository';
import { SSE_CONTENT_TYPE, SseSubjectKind } from './realtime.constants';
import { REALTIME_DOCS } from './realtime-events.docs';
import { RealtimeHub } from './realtime-hub.service';
import { SseConnection } from './sse-connection';

@AppController('events', ApiTag.AppEvents)
export class AppEventsController {
  constructor(
    private readonly hub: RealtimeHub,
    private readonly audience: RealtimeAudienceRepository,
    private readonly config: AppConfigService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Живые события (SSE)',
    description: REALTIME_DOCS.app,
  })
  @ApiProduces(SSE_CONTENT_TYPE)
  @ApiOkResponse({ description: 'Поток событий `text/event-stream`.' })
  @ApiStandardErrors()
  async stream(
    @CurrentOperator() operator: AuthenticatedOperator,
    @Res() response: Response,
  ): Promise<void> {
    const regionIds = new Set(
      await this.audience.regionIdsOf(operator.operatorId),
    );
    const connection = new SseConnection(
      {
        kind: SseSubjectKind.Operator,
        operatorId: operator.operatorId,
        regionIds,
      },
      response,
      this.config.get('SSE_PING_INTERVAL_MS'),
    );
    const disconnect = this.hub.register(connection);
    response.on('close', disconnect);
  }
}
