import type { Response } from 'express';
import { SSE_HEADERS, SSE_PING } from './realtime.constants';
import type { RealtimeEnvelope } from './realtime-envelope';
import type { SseSubject } from './realtime-filter';

/** Комментарий в начале потока: клиент сразу видит, что соединение открыто. */
const SSE_OPEN = ': connected\n\n';

/** Одно открытое SSE-соединение: адресат и запись событий в ответ. */
export class SseConnection {
  private readonly pingTimer: NodeJS.Timeout;

  constructor(
    readonly subject: SseSubject,
    private readonly response: Response,
    pingIntervalMs: number,
  ) {
    response.writeHead(200, SSE_HEADERS);
    response.write(SSE_OPEN);
    this.pingTimer = setInterval(
      () => response.write(SSE_PING),
      pingIntervalMs,
    );
  }

  /** `event:` + `data:` по формату text/event-stream. */
  send(envelope: RealtimeEnvelope): void {
    this.response.write(
      `event: ${envelope.event}\ndata: ${JSON.stringify(envelope.data)}\n\n`,
    );
  }

  close(): void {
    clearInterval(this.pingTimer);
    this.response.end();
  }
}
