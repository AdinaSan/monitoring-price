import {
  RateLimit,
  RateLimitTier,
} from '../../common/rate-limit/rate-limit.decorator';
import { Body, HttpCode, HttpStatus, Post, Req, Res } from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { ADMIN_SESSION_COOKIE } from '../../common/constants/auth.constants';
import { HttpHeader } from '../../common/constants/http-headers.constants';
import { AdminPublicController } from '../../common/decorators/admin-controller.decorator';
import {
  ApiErrorResponse,
  ApiStandardErrors,
} from '../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { type RequestMeta, ReqMeta } from '../../common/http/request-meta';
import { ApiTag } from '../../common/swagger/api-tags';
import { SessionCookie } from '../sessions/session-cookie';
import { SessionsService } from '../sessions/sessions.service';
import { AuthService } from './auth.service';
import {
  ACCESS_DENIED_EXAMPLE,
  INVALID_CREDENTIALS_EXAMPLE,
  LOCKED_EXAMPLE,
} from './dto/auth.examples';
import { type LoginRequest, LoginRequestSchema } from './dto/login.dto';
import { ME_EXAMPLE, type Me, MeSchema } from './dto/me.dto';
import { LOGIN_DESCRIPTION, LOGOUT_DESCRIPTION } from './auth.docs';

@AdminPublicController('auth', ApiTag.AdminAuth)
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionsService,
    private readonly cookie: SessionCookie,
  ) {}

  @Post('login')
  @RateLimit(RateLimitTier.Auth)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Войти в админку', description: LOGIN_DESCRIPTION })
  @ApiOkResponse({
    description: `Вход выполнен: тело — \`Me\`, cookie \`${ADMIN_SESSION_COOKIE}\` установлена.`,
    standardSchema: MeSchema,
    example: ME_EXAMPLE,
    headers: {
      [HttpHeader.SetCookie]: {
        description: `\`${ADMIN_SESSION_COOKIE}=<token>; Path=/; HttpOnly; SameSite=Lax\` (+ \`Secure\` в production, + \`Expires\` при «Запомнить меня»).`,
        schema: { type: 'string' },
      },
    },
  })
  @ApiErrorResponse(ErrorCode.AUTH_INVALID_CREDENTIALS, {
    description:
      'Неверный логин или пароль (не уточняется, что именно). `details.attempts_left` — попыток до блокировки; для несуществующего логина считается так же.',
    details: INVALID_CREDENTIALS_EXAMPLE,
  })
  @ApiErrorResponse(ErrorCode.AUTH_ACCESS_DENIED, {
    description:
      'Пароль верный, но учётная запись отключена (`reason: disabled`) или без офисной роли (`reason: no_role`); `details.contact` — к кому обратиться.',
    details: ACCESS_DENIED_EXAMPLE,
  })
  @ApiErrorResponse(ErrorCode.AUTH_LOCKED, {
    description: `Вход заблокирован после серии неудачных попыток. Заголовок \`${HttpHeader.RetryAfter}\` и \`details.retry_after_seconds\` — секунды до разблокировки.`,
    details: LOCKED_EXAMPLE,
  })
  @ApiStandardErrors()
  async login(
    @Body({ schema: LoginRequestSchema }) body: LoginRequest,
    @ReqMeta() meta: RequestMeta,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Me> {
    const { me, session } = await this.auth.login(body, meta);
    this.cookie.write(
      response,
      session.token,
      session.remember ? session.expiresAt : null,
    );
    return me;
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Выйти из админки',
    description: LOGOUT_DESCRIPTION,
  })
  @ApiNoContentResponse({
    description: 'Сессия завершена (или её не было), cookie удалена.',
  })
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const token = this.cookie.read(request);
    if (token !== undefined) {
      await this.sessions.revokeByToken(token);
    }
    this.cookie.clear(response);
  }
}
