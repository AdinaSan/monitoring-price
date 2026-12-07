import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { HttpHeader } from '../constants/http-headers.constants';

/** Длинный User-Agent обрезается: в журналах достаточно начала строки. */
export const USER_AGENT_MAX_LENGTH = 512;

/** Сведения о запросе для журналов (сессии, попытки входа, аудит). Без HTTP-типов — для сервисов. */
export interface RequestMeta {
  /** IP клиента; за прокси — адрес прокси, пока не настроен `trust proxy`. */
  readonly ip: string | null;
  readonly userAgent: string | null;
  /** X-Request-Id — связь записи журнала с логами. */
  readonly requestId: string | null;
}

export function readRequestMeta(request: Request): RequestMeta {
  const userAgent = request.get(HttpHeader.UserAgent);
  return {
    ip: request.ip ?? null,
    userAgent:
      userAgent === undefined
        ? null
        : userAgent.slice(0, USER_AGENT_MAX_LENGTH),
    requestId: typeof request.id === 'string' ? request.id : null,
  };
}

/** Параметр контроллера: `@ReqMeta() meta: RequestMeta`. */
export const ReqMeta = createParamDecorator(
  (_data: unknown, context: ExecutionContext): RequestMeta =>
    readRequestMeta(context.switchToHttp().getRequest<Request>()),
);
