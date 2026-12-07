import type { SecuritySchemeObject } from '@nestjs/swagger';
import { ADMIN_SESSION_COOKIE } from '../constants/auth.constants';
import { HttpHeader } from '../constants/http-headers.constants';

export const ADMIN_SESSION_SCHEME: SecuritySchemeObject = {
  type: 'apiKey',
  in: 'cookie',
  name: ADMIN_SESSION_COOKIE,
  description: [
    'Сессия админки. Выдаётся `POST /api/v1/admin/auth/login` в cookie',
    `\`${ADMIN_SESSION_COOKIE}\` (HttpOnly, Secure, SameSite=Lax).`,
    'Браузер отправляет её автоматически; запросы с фронтенда — с `credentials: "include"`.',
    'Нет или истекла — 401 `UNAUTHORIZED` / `SESSION_EXPIRED`; нет права по роли или региону — 403 `FORBIDDEN`.',
    'CSRF: POST/PUT/PATCH/DELETE принимаются только с `Origin` (или `Referer`) из CORS_ORIGINS либо с адреса самого API —',
    'иначе 403 `ORIGIN_NOT_ALLOWED`; запросы без обоих заголовков (не браузер) пропускаются.',
  ].join(' '),
};

export const MINI_APP_SESSION_SCHEME: SecuritySchemeObject = {
  type: 'http',
  scheme: 'bearer',
  bearerFormat: 'opaque',
  description: [
    'Сессия Mini App оператора. Mini App отправляет Telegram `initData` в',
    '`POST /api/v1/app/auth/telegram`; сервер проверяет подпись и возвращает токен сессии.',
    `Дальше токен передаётся в заголовке \`${HttpHeader.Authorization}: Bearer <token>\`.`,
    'Неверная подпись initData — 401 `TELEGRAM_INIT_DATA_INVALID`; истёкший токен — 401 `SESSION_EXPIRED`.',
  ].join(' '),
};

export const SERVICE_TOKEN_SCHEME: SecuritySchemeObject = {
  type: 'apiKey',
  in: 'header',
  name: HttpHeader.InternalToken,
  description: [
    'Сервисный токен для внутренних вызовов Telegram-бота.',
    `Передаётся в заголовке \`${HttpHeader.InternalToken}\`; значение — переменная окружения INTERNAL_API_TOKEN.`,
    'Только для сервер-сервер вызовов, в браузер не попадает.',
  ].join(' '),
};
