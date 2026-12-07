import {
  BrowserClient,
  dedupeIntegration,
  defaultStackParser,
  getCurrentScope,
  globalHandlersIntegration,
  linkedErrorsIntegration,
  makeFetchTransport,
} from "@sentry/browser";

/** Только ошибки, без замеров производительности. */
const TRACES_SAMPLE_RATE = 0;

export type ReportError = (error: unknown) => void;

/**
 * Минимальный клиент Sentry: необработанные ошибки и отклонённые промисы, цепочки причин, без
 * дублей. Без трассировки, повторов сессий и хлебных крошек — чтобы чанк был маленьким.
 */
export function startSentry(dsn: string, environment: string): ReportError {
  const client = new BrowserClient({
    dsn,
    environment,
    tracesSampleRate: TRACES_SAMPLE_RATE,
    transport: makeFetchTransport,
    stackParser: defaultStackParser,
    integrations: [globalHandlersIntegration(), linkedErrorsIntegration(), dedupeIntegration()],
  });
  getCurrentScope().setClient(client);
  client.init();
  return (error) => {
    client.captureException(error);
  };
}
