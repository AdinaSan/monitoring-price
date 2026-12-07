import { parseRealtimeEvent, REALTIME_EVENT_NAMES, type RealtimeEvent } from "@/shared/api/events";

export type StreamStatus = "connecting" | "open" | "reconnecting";

/** Минимум EventSource, который нужен клиенту (подменяется в тестах). */
export interface EventSourceLike {
  readonly readyState: number;
  onopen: ((event: Event) => void) | null;
  onerror: ((event: Event) => void) | null;
  addEventListener: (type: string, listener: (event: MessageEvent<string>) => void) => void;
  close: () => void;
}

export type EventSourceFactory = (url: string) => EventSourceLike;

export interface EventStreamOptions {
  url: string;
  createSource: EventSourceFactory;
  onEvent: (event: RealtimeEvent) => void;
  /** После переподключения — данные могли устареть, перезапросить всё. */
  onReconnect: () => void;
  onStatus: (status: StreamStatus) => void;
  /** Пауза переподключения: `base * 2^n` + случайные до 30 %, не больше `max`. */
  backoff: { baseMs: number; maxMs: number };
  random?: () => number;
}

const EVENT_SOURCE_CLOSED = 2;
const JITTER_SHARE = 0.3;

/**
 * Поток живых событий с переподключением. Встроенный повтор EventSource не поможет, если соединение
 * закрыто окончательно (`CLOSED`, например сервер ответил ошибкой) — тогда переподключаемся сами
 * с экспоненциальной паузой и случайным разбросом. После удачного переподключения — `onReconnect`.
 */
export class EventStream {
  private source: EventSourceLike | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private attempt = 0;
  private everOpened = false;
  private stopped = false;

  private readonly options: EventStreamOptions;

  constructor(options: EventStreamOptions) {
    this.options = options;
  }

  start(): void {
    this.stopped = false;
    this.connect();
  }

  stop(): void {
    this.stopped = true;
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.source?.close();
    this.source = null;
  }

  private connect(): void {
    this.options.onStatus(this.everOpened ? "reconnecting" : "connecting");
    const source = this.options.createSource(this.options.url);
    this.source = source;
    source.onopen = () => {
      if (this.everOpened || this.attempt > 0) this.options.onReconnect();
      this.everOpened = true;
      this.attempt = 0;
      this.options.onStatus("open");
    };
    source.onerror = () => {
      if (this.stopped) return;
      this.options.onStatus("reconnecting");
      if (source.readyState === EVENT_SOURCE_CLOSED) this.scheduleReconnect();
    };
    for (const name of REALTIME_EVENT_NAMES) {
      source.addEventListener(name, (message) => {
        const event = parseRealtimeEvent(name, message.data);
        if (event) this.options.onEvent(event);
      });
    }
  }

  private scheduleReconnect(): void {
    this.source?.close();
    this.source = null;
    const { baseMs, maxMs } = this.options.backoff;
    const random = this.options.random ?? Math.random;
    const delay = Math.min(baseMs * 2 ** this.attempt, maxMs);
    this.attempt += 1;
    this.timer = setTimeout(
      () => {
        this.timer = null;
        if (!this.stopped) this.connect();
      },
      delay + delay * JITTER_SHARE * random(),
    );
  }
}
