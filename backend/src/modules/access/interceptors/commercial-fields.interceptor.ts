import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { map, type Observable } from 'rxjs';
import { ApiAudience, resolveAudience } from '../../../common/http/audience';
import { stripCommercialFields } from '../../../common/security/commercial-fields';
import { findAdminPrincipal } from '../admin-principal';
import { Permission } from '../permission.enum';

/**
 * BE-1.07: закупочная цена, оборот и объём продаж уходят только в админку и только с правом
 * `purchase_price.view`. Во всех остальных ответах (Mini App, бот, админка без права) такие
 * поля вырезаются глобально — это страховка поверх отдельных схем ответов для `/app` и `/admin`.
 * Безопасно по умолчанию: маршрут без аудитории тоже очищается.
 */
@Injectable()
export class CommercialFieldsInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (this.canSeeCommercialData(context)) {
      return next.handle();
    }
    return next.handle().pipe(map(stripCommercialFields));
  }

  private canSeeCommercialData(context: ExecutionContext): boolean {
    if (resolveAudience(this.reflector, context) !== ApiAudience.Admin) {
      return false;
    }
    const principal = findAdminPrincipal(
      context.switchToHttp().getRequest<Request>(),
    );
    return principal?.permissions.has(Permission.PurchasePriceView) ?? false;
  }
}
