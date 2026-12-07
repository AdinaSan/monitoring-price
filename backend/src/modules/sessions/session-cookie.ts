import { Injectable } from '@nestjs/common';
import type { CookieOptions, Request, Response } from 'express';
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_COOKIE_PATH,
} from '../../common/constants/auth.constants';
import { HttpHeader } from '../../common/constants/http-headers.constants';
import { readCookie } from '../../common/http/cookies';
import { AppConfigService } from '../../config/app-config.service';

/**
 * Cookie сессии админки по контракту: HttpOnly, Secure в production, SameSite=Lax, Path=/.
 * Без «Запомнить меня» — сессионная cookie (живёт до закрытия браузера, срок держит сервер);
 * с ним — cookie до `expires_at` сессии, переиздаётся при продлении.
 */
@Injectable()
export class SessionCookie {
  constructor(private readonly config: AppConfigService) {}

  read(request: Request): string | undefined {
    return readCookie(request.get(HttpHeader.Cookie), ADMIN_SESSION_COOKIE);
  }

  write(response: Response, token: string, persistentUntil: Date | null): void {
    response.cookie(ADMIN_SESSION_COOKIE, token, {
      ...this.baseOptions(),
      ...(persistentUntil === null ? {} : { expires: persistentUntil }),
    });
  }

  clear(response: Response): void {
    response.clearCookie(ADMIN_SESSION_COOKIE, this.baseOptions());
  }

  private baseOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.config.isProduction,
      sameSite: 'lax',
      path: ADMIN_SESSION_COOKIE_PATH,
    };
  }
}
