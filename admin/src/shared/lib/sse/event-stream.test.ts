import { afterEach, describe, expect, it, vi } from "vitest";
import { EventStream, type EventSourceLike, type StreamStatus } from "./event-stream";

const OPEN = 1;
const CLOSED = 2;

class FakeSource implements EventSourceLike {
  readyState = 0;
  onopen: ((event: Event) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  closed = false;
  private readonly listeners = new Map<string, (event: MessageEvent<string>) => void>();

  addEventListener(type: string, listener: (event: MessageEvent<string>) => void) {
    this.listeners.set(type, listener);
  }
  close() {
    this.closed = true;
  }
  open() {
    this.readyState = OPEN;
    this.onopen?.(new Event("open"));
  }
  emit(type: string, data: string) {
    this.listeners.get(type)?.(new MessageEvent(type, { data }));
  }
  fail() {
    this.readyState = CLOSED;
    this.onerror?.(new Event("error"));
  }
}

function setup() {
  const sources: FakeSource[] = [];
  const events: string[] = [];
  const statuses: StreamStatus[] = [];
  const onReconnect = vi.fn();
  const stream = new EventStream({
    url: "/api/v1/admin/events",
    createSource: () => {
      const source = new FakeSource();
      sources.push(source);
      return source;
    },
    onEvent: (event) => events.push(`${event.name}:${event.taskId}`),
    onReconnect,
    onStatus: (status) => statuses.push(status),
    backoff: { baseMs: 1_000, maxMs: 30_000 },
    random: () => 0,
  });
  return { stream, sources, events, statuses, onReconnect };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("EventStream (AD-3.01)", () => {
  it("passes valid events and ignores malformed ones", () => {
    const { stream, sources, events } = setup();
    stream.start();
    const [source] = sources;
    source?.open();
    source?.emit(
      "task.locked",
      JSON.stringify({ task_id: "t1", wave_id: "w1", expires_at: "x", locked_by_name: null }),
    );
    source?.emit("task.locked", "{not json");
    source?.emit("row.changed", JSON.stringify({ task_id: "t1" }));
    expect(events).toEqual(["task.locked:t1"]);
  });

  it("reconnects with backoff after a closed stream and refetches on reopen", () => {
    vi.useFakeTimers();
    const { stream, sources, statuses, onReconnect } = setup();
    stream.start();
    sources[0]?.open();
    sources[0]?.fail();
    expect(statuses.at(-1)).toBe("reconnecting");
    expect(sources[0]?.closed).toBe(true);
    vi.advanceTimersByTime(999);
    expect(sources).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(sources).toHaveLength(2);
    sources[1]?.open();
    expect(onReconnect).toHaveBeenCalledOnce();
    expect(statuses.at(-1)).toBe("open");
  });

  it("stops: no reconnect after stop()", () => {
    vi.useFakeTimers();
    const { stream, sources } = setup();
    stream.start();
    sources[0]?.fail();
    stream.stop();
    vi.advanceTimersByTime(60_000);
    expect(sources).toHaveLength(1);
  });
});
