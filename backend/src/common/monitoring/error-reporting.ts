import * as Sentry from '@sentry/node';

/** Доля транзакций для трассировки: только ошибки, без замеров производительности. */
const TRACES_SAMPLE_RATE = 0;

export interface ErrorReportingOptions {
  /** DSN проекта Sentry (или совместимого self-hosted, например GlitchTip); пусто — выключено. */
  dsn: string | undefined;
  environment: string;
  release: string | undefined;
}

/**
 * Мониторинг ошибок (CMN-6.04): Sentry включается, только если задан `SENTRY_DSN`.
 * Без DSN `reportError` ничего не отправляет — разработка и тесты работают как раньше.
 */
export function initErrorReporting(options: ErrorReportingOptions): boolean {
  if (options.dsn === undefined || options.dsn === '') return false;
  Sentry.init({
    dsn: options.dsn,
    environment: options.environment,
    release: options.release,
    tracesSampleRate: TRACES_SAMPLE_RATE,
    // Персональные данные (IP, cookie, тело запроса) SDK по умолчанию не отправляет.
  });
  return true;
}

/** Сообщить о сбое: необработанное исключение API или упавшая фоновая задача. */
export function reportError(
  error: unknown,
  context?: Record<string, string>,
): void {
  Sentry.captureException(error, context ? { tags: context } : undefined);
}
