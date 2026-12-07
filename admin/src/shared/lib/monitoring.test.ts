import { describe, expect, it, vi } from "vitest";
import { initMonitoring, reportClientError } from "./monitoring";
import { startSentry } from "./sentry-client";

const send = vi.fn();
vi.mock("./sentry-client", () => ({ startSentry: vi.fn(() => send) }));

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

describe("мониторинг ошибок (CMN-6.04)", () => {
  it("без /client-config.json (dev) — выключен", async () => {
    await expect(initMonitoring(() => json({}, 404))).resolves.toBe(false);
    expect(startSentry).not.toHaveBeenCalled();
  });

  it("пустой DSN — выключен", async () => {
    await expect(
      initMonitoring(() => json({ sentry_dsn: "", environment: "staging" })),
    ).resolves.toBe(false);
    expect(startSentry).not.toHaveBeenCalled();
  });

  it("DSN из конфига сервера — Sentry включён, ошибки уходят в него", async () => {
    const dsn = "https://key@o1.ingest.sentry.io/2";
    await expect(
      initMonitoring(() => json({ sentry_dsn: dsn, environment: "staging" })),
    ).resolves.toBe(true);
    expect(startSentry).toHaveBeenCalledWith(dsn, "staging");
    const error = new Error("boom");
    reportClientError(error);
    await vi.waitFor(() => expect(send).toHaveBeenCalledWith(error));
  });
});
