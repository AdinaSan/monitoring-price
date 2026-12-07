import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { ActorContext } from '../../../common/http/actor-context';
import { readRequestMeta } from '../../../common/http/request-meta';
import { type AdminPrincipal, requireAdminPrincipal } from '../admin-principal';

/** Параметр контроллера админки: `@CurrentAdmin() admin: AdminPrincipal`. */
export const CurrentAdmin = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AdminPrincipal =>
    requireAdminPrincipal(context.switchToHttp().getRequest<Request>()),
);

/** Параметр контроллера: `@Actor() actor: ActorContext` (principal + IP, User-Agent, X-Request-Id). */
export const Actor = createParamDecorator(
  (_data: unknown, context: ExecutionContext): ActorContext => {
    const request = context.switchToHttp().getRequest<Request>();
    return {
      actorId: requireAdminPrincipal(request).userId,
      ...readRequestMeta(request),
    };
  },
);
