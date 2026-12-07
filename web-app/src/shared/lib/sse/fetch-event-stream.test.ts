import { afterEach, describe, expect, it, vi } from "vitest";
import { FetchEventStream, type StreamStatus } from "./fetch-event-stream";
import type { SseMessage } from "./sse-parser";

const encoder = new TextEncoder();

/** Ответ-поток, который отдаёт куски и закрывается. */
function streamResponse(chunks: readonly string[]): Response {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } });
}

function setup(responses: Response[], refresh = true) {
  const seen: Headers[] = [];
  const messages: SseMessage[] = [];
  const statuses: StreamStatus[] = [];
  const onReconnect = vi.fn();
  const refreshAuth = vi.fn(() => Promise.resolve(refresh));
  let token = "t1";
  const stream = new FetchEventStream({
    url: "/api/v1/app/events",
    getToken: () => token,
    refreshAuth: () => {
      token = "t2";
      return refreshAuth();
    },
    onMessage: (message) => messages.push(message),
    onReconnect,
    onStatus: (status) => statuses.push(status),
    backoff: { baseMs: 1_000, maxMs: 30_000 },
    random: () => 0,
    fetch: (_input, init) => {
      seen.push(new Headers(init?.headers));
      return Promise.resolve(responses.shift() ?? new Response(null, { status: 503 }));
    },
  });
  return { stream, seen, messages, statuses, onReconnect, refreshAuth };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("FetchEventStream (WA-3.10)", () => {
  it("sends the Bearer token and delivers messages", async () => {
    const { stream, seen, messages } = setup([
      streamResponse(['event: row.changed\ndata: {"task_id":"t"}\n\n']),
    ]);
    stream.start();
    await vi.waitFor(() => expect(messages).toHaveLength(1));
    stream.stop();
    expect(seen[0]?.get("Authorization")).toBe("Bearer t1");
    expect(messages[0]?.event).toBe("row.changed");
  });

  it("401 → silent re-login and a new connection with the fresh token", async () => {
    const { stream, seen, refreshAuth } = setup([
      new Response(null, { status: 401 }),
      streamResponse([]),
    ]);
    stream.start();
    await vi.waitFor(() => expect(seen).toHaveLength(2));
    stream.stop();
    expect(refreshAuth).toHaveBeenCalledOnce();
    expect(seen[1]?.get("Authorization")).toBe("Bearer t2");
  });

  it("stops when re-login fails", async () => {
    const { stream, seen, statuses } = setup([new Response(null, { status: 401 })], false);
    stream.start();
    await vi.waitFor(() => expect(seen).toHaveLength(1));
    await Promise.resolve();
    expect(statuses).not.toContain("reconnecting");
  });

  it("reconnects after the stream ends and refetches on reopen", async () => {
    vi.useFakeTimers();
    const { stream, seen, onReconnect } = setup([streamResponse([]), streamResponse([])]);
    stream.start();
    await vi.waitFor(() => expect(seen).toHaveLength(1));
    await vi.advanceTimersByTimeAsync(1_000);
    await vi.waitFor(() => expect(seen).toHaveLength(2));
    await vi.waitFor(() => expect(onReconnect).toHaveBeenCalled());
    stream.stop();
  });
});
