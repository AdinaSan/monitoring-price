import { applyDecorators } from '@nestjs/common';
import { ApiBearerAuth, ApiCookieAuth, ApiSecurity } from '@nestjs/swagger';
import { SecurityScheme } from '../constants/auth.constants';
import { ErrorCode } from '../errors/error-code.enum';
import { ApiErrorResponse } from './api-error-responses.decorator';

/*
 * Декораторы документируют схему авторизации и ошибки 401/403.
 * Проверку выполняют глобальные guard'ы (AdminSessionGuard, OriginGuard, PermissionsGuard);
 * для админки используйте `@AdminController`, он подключает и документацию, и проверки.
 */

const CSRF_DESCRIPTION =
  'Только для POST/PUT/PATCH/DELETE: заголовок `Origin` (или `Referer`) не из списка разрешённых адресов админки (CORS_ORIGINS) — защита cookie-сессии от CSRF.';

/** Ошибка CSRF-проверки Origin для изменяющих запросов админки. */
export function ApiAdminCsrf() {
  return ApiErrorResponse(ErrorCode.ORIGIN_NOT_ALLOWED, {
    description: CSRF_DESCRIPTION,
  });
}

/** Эндпоинт админки: cookie-сессия после входа по логину и паролю. */
export function ApiAdminAuth() {
  return applyDecorators(
    ApiCookieAuth(SecurityScheme.AdminSession),
    ApiErrorResponse(ErrorCode.UNAUTHORIZED, {
      description: 'Нет cookie сессии или сессия завершена — экран входа.',
    }),
    ApiErrorResponse(ErrorCode.SESSION_EXPIRED, {
      description:
        'Сессия истекла по бездействию или сроку «Запомнить меня» — экран входа.',
    }),
    ApiErrorResponse(ErrorCode.FORBIDDEN, {
      description:
        'Нет права по матрице ролей (`details.required` — нужные права) или объект в чужом регионе (`details.reason = region_not_allowed`).',
      details: { reason: 'missing_permission', required: ['users.manage'] },
    }),
    ApiAdminCsrf(),
  );
}

/** Эндпоинт Mini App: Bearer-сессия, выданная после проверки Telegram initData. */
export function ApiMiniAppAuth() {
  return applyDecorators(
    ApiBearerAuth(SecurityScheme.MiniAppSession),
    ApiErrorResponse(ErrorCode.UNAUTHORIZED, {
      description:
        'Нет заголовка `Authorization: Bearer <token>`, токен неизвестен или сессия завершена — тихий повторный вход с текущим initData.',
    }),
    ApiErrorResponse(ErrorCode.SESSION_EXPIRED, {
      description:
        'Сессия истекла (`app_session_ttl_hours`) — тихий повторный вход с текущим initData.',
    }),
    ApiErrorResponse(ErrorCode.OPERATOR_REVOKED, {
      description:
        'Офис отключил доступ оператора: все его сессии погашены сразу. `details.contact` — менеджер региона или суперадмин. Экран «Доступ отключён».',
      details: {
        contact: { name: 'Малика Турсунова', phone: '+998901234567' },
      },
    }),
  );
}

/** Внутренний эндпоинт для Telegram-бота: сервисный токен в заголовке. */
export function ApiServiceAuth() {
  return applyDecorators(
    ApiSecurity(SecurityScheme.ServiceToken),
    ApiErrorResponse(ErrorCode.UNAUTHORIZED, {
      description:
        'Нет заголовка `X-Internal-Token` или токен не совпал с INTERNAL_API_TOKEN (сравнение за постоянное время). Токен не настроен на сервере — тоже 401.',
    }),
  );
}
