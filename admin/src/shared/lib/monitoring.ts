import type { ReportError } from "./sentry-client";
import { z } from "zod";

/** Настройки клиента, которые веб-сервер отдаёт во время работы (Caddy, `docker/caddy/Caddyfile`). */
const CLIENT_CONFIG_URL = "/client-config.json";

const ClientConfigSchema = z.object({
  sentry_dsn: z.string(),
  environment: z.string().min(1),
});

let report: Promise<ReportError> | null = null;

/**
 * Мониторинг ошибок (CMN-6.04): если сервер отдал DSN, SDK Sentry подгружается отдельным чанком
 * и ловит необработанные ошибки. Без конфига (dev, тесты) или с пустым DSN — ничего не делает.
 */
export async function initMonitoring(fetchConfig: typeof fetch = fetch): Promise<boolean> {
  try {
    const response = await fetchConfig(CLIENT_CONFIG_URL, { cache: "no-store" });
    if (!response.ok) return false;
    const config = ClientConfigSchema.safeParse(await response.json());
    if (!config.success || config.data.sentry_dsn === "") return false;
    const { sentry_dsn: dsn, environment } = config.data;
    report = import("./sentry-client").then((sdk) => sdk.startSentry(dsn, environment));
    await report;
    return true;
  } catch {
    // Мониторинг не должен ломать запуск приложения.
    return false;
  }
}

/** Сообщить об ошибке, пойманной приложением (экран сбоя маршрута и т. п.). */
export function reportClientError(error: unknown): void {
  void report?.then((send) => send(error));
}
