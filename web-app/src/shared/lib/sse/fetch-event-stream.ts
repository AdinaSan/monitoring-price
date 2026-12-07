import { SseParser, type SseMessage } from "./sse-parser";

export type StreamStatus = "connecting" | "open" | "reconnecting";

const HTTP_UNAUTHORIZED = 401;
const JITTER_SHARE = 0.3;

export interface FetchEventStreamOptions {
  url: string;
  getToken: () => string | null;
  /** Тихий повторный вход на 401; `false` — поток останавливается (экран входа покажет сессия). */
  refreshAuth: () => Promise<boolean>;
  onMessage: (message: SseMessage) => void;
  /** После переподключения данные могли устареть — перезапросить. */
  onReconnect: () => void;
  onStatus: (status: StreamStatus) => void;
  backoff: { baseMs: number; maxMs: number };
  fetch?: typeof globalThis.fetch;
  random?: () => number;
}

/**
 * SSE поверх `fetch`: `EventSource` не умеет заголовок `Authorization`, а Mini App входит Bearer-токеном.
 * Обрыв или конец потока — переподключение с экспоненциальной паузой и разбросом; 401 — тихий вход.
 */
export class FetchEventStream {
  private controller: AbortController | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private attempt = 0;
  private everOpened = false;
  private stopped = true;
  private readonly options: FetchEventStreamOptions;

  constructor(options: FetchEventStreamOptions) {
    this.options = options;
  }

  start(): void {
    this.stopped = false;
    void this.connect();
  }

  stop(): void {
    this.stopped = true;
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.controller?.abort();
    this.controller = null;
  }

  private async connect(): Promise<void> {
    this.options.onStatus(this.everOpened ? "reconnecting" : "connecting");
    const controller = new AbortController();
    this.controller = controller;
    const fetchImpl = this.options.fetch ?? globalThis.fetch.bind(globalThis);
    try {
      const token = this.options.getToken();
      const response = await fetchImpl(this.options.url, {
        headers: token ? { Authorization: `Bearer ${token}`, Accept: "text/event-stream" } : {},
        signal: controller.signal,
      });
      if (response.status === HTTP_UNAUTHORIZED) {
        if (await this.options.refreshAuth()) {
          if (!this.stopped) void this.connect();
        } else this.stop();
        return;
      }
      if (!response.ok || !response.body) throw new Error(`SSE ${String(response.status)}`);
      this.opened();
      await this.read(response.body);
    } catch {
      // Обрыв сети, abort при stop() или ошибка сервера — переподключение ниже.
    }
    if (!this.stopped) this.scheduleReconnect();
  }

  private opened(): void {
    if (this.everOpened || this.attempt > 0) this.options.onReconnect();
    this.everOpened = true;
    this.attempt = 0;
    this.options.onStatus("open");
  }

  private async read(body: ReadableStream<Uint8Array>): Promise<void> {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    const parser = new SseParser();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      for (const message of parser.feed(decoder.decode(value, { stream: true }))) {
        this.options.onMessage(message);
      }
    }
  }

  private scheduleReconnect(): void {
    this.options.onStatus("reconnecting");
    const { baseMs, maxMs } = this.options.backoff;
    const random = this.options.random ?? Math.random;
    const delay = Math.min(baseMs * 2 ** this.attempt, maxMs);
    this.attempt += 1;
    this.timer = setTimeout(
      () => {
        this.timer = null;
        if (!this.stopped) void this.connect();
      },
      delay + delay * JITTER_SHARE * random(),
    );
  }
}
