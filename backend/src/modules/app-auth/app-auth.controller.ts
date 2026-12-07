import {
  RateLimit,
  RateLimitTier,
} from '../../common/rate-limit/rate-limit.decorator';
import { Body, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AppPublicController } from '../../common/decorators/app-controller.decorator';
import {
  ApiErrorResponse,
  ApiStandardErrors,
} from '../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { type RequestMeta, ReqMeta } from '../../common/http/request-meta';
import { ApiTag } from '../../common/swagger/api-tags';
import { APP_AUTH_DOCS } from './app-auth.docs';
import { AppAuthService } from './app-auth.service';
import {
  APP_SESSION_EXAMPLE,
  type AppSession,
  AppSessionSchema,
  type TelegramAuthRequest,
  TelegramAuthRequestSchema,
} from './dto/app-auth.dto';
import { APP_ERROR_EXAMPLES } from './dto/app-errors.dto';

@AppPublicController('auth', ApiTag.AppAuth)
export class AppAuthController {
  constructor(private readonly auth: AppAuthService) {}

  @Post('telegram')
  @RateLimit(RateLimitTier.Auth)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Войти по Telegram initData',
    description: APP_AUTH_DOCS.telegram,
  })
  @ApiOkResponse({
    description: 'Подпись верна, оператор активен: токен сессии и профиль.',
    standardSchema: AppSessionSchema,
    example: APP_SESSION_EXAMPLE,
  })
  @ApiErrorResponse(ErrorCode.TELEGRAM_INIT_DATA_INVALID, {
    description:
      'initData не прошли проверку: `details.reason` — `signature` (подпись неверна), `expired` (`auth_date` старше параметра), `malformed` (не разбирается, нет `hash`/`auth_date`/`user`, повтор ключа). Экран «Откройте Mini App заново из бота».',
    details: APP_ERROR_EXAMPLES.initDataInvalid,
  })
  @ApiErrorResponse(ErrorCode.OPERATOR_NOT_REGISTERED, {
    description:
      'Telegram-аккаунт не привязан к активному оператору (не активировал приглашение). `details` — `{}`. Экран «Войдите по ссылке-приглашению в боте».',
    details: {},
  })
  @ApiErrorResponse(ErrorCode.OPERATOR_REVOKED, {
    description:
      'Доступ отключён офисом. `details.contact` — менеджер региона или суперадмин (`phone` может быть `null`). Экран «Доступ отключён».',
    details: APP_ERROR_EXAMPLES.revoked,
  })
  @ApiStandardErrors()
  login(
    @Body({ schema: TelegramAuthRequestSchema }) body: TelegramAuthRequest,
    @ReqMeta() meta: RequestMeta,
  ): Promise<AppSession> {
    return this.auth.login(body.init_data, meta);
  }
}
