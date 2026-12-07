import { describe, expect, it } from "vitest";
import { SseParser } from "./sse-parser";

describe("SseParser", () => {
  it("splits messages across chunks, skips comments, joins multi-line data", () => {
    const parser = new SseParser();
    expect(parser.feed(': connected\n\nevent: row.changed\ndata: {"a"')).toEqual([]);
    expect(parser.feed(":1}\n\n: ping\n\nevent: x\ndata: l1\ndata: l2\r\n\r\n")).toEqual([
      { event: "row.changed", data: '{"a":1}' },
      { event: "x", data: "l1\nl2" },
    ]);
  });
});
