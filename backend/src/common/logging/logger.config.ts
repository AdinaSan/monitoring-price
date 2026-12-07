import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Params } from 'nestjs-pino';
import type { AppConfigService } from '../../config/app-config.service';
import { LogLevel } from '../../config/env.constants';
import { HEALTH_PATH_PREFIX } from '../constants/api.constants';
import {
  LOG_REDACT_PATHS,
  LOG_REDACTED_VALUE,
  redactRequestUrl,
} from './log-redaction';
import { resolveRequestId } from './request-id';

/** Человекочитаемый вывод — только в development (pino-pretty — dev-зависимость). */
const PRETTY_TRANSPORT = {
  target: 'pino-pretty',
  options: {
    singleLine: true,
    colorize: true,
    translateTime: 'SYS:HH:MM:ss.l',
    ignore: 'pid,hostname',
  },
};

const HTTP_CLIENT_ERROR_MIN = 400;
const HTTP_SERVER_ERROR_MIN = 500;

type AccessLogLevel = LogLevel.Info | LogLevel.Warn | LogLevel.Error;

/** Health-пробы оркестратора идут каждые несколько секунд — в access-лог их не пишем. */
function isHealthCheckRequest(request: IncomingMessage): boolean {
  return request.url?.startsWith(HEALTH_PATH_PREFIX) ?? false;
}

/** 5xx — error, 4xx — warn, остальное — info. */
function accessLogLevel(
  _request: IncomingMessage,
  response: ServerResponse,
  error?: Error,
): AccessLogLevel {
  if (error || response.statusCode >= HTTP_SERVER_ERROR_MIN) {
    return LogLevel.Error;
  }
  return response.statusCode >= HTTP_CLIENT_ERROR_MIN
    ? LogLevel.Warn
    : LogLevel.Info;
}

/** Параметры nestjs-pino: уровень, request-id, редактирование секретов и ПДн. */
export function createLoggerParams(config: AppConfigService): Params {
  return {
    pinoHttp: {
      level: config.get('LOG_LEVEL'),
      genReqId: resolveRequestId,
      customLogLevel: accessLogLevel,
      redact: { paths: [...LOG_REDACT_PATHS], censor: LOG_REDACTED_VALUE },
      serializers: { req: redactRequestUrl },
      autoLogging: { ignore: isHealthCheckRequest },
      transport: config.isDevelopment ? PRETTY_TRANSPORT : undefined,
    },
  };
}
