import {
  API_DOCS_JSON_PATH,
  API_GLOBAL_PREFIX,
} from '../constants/api.constants';
import { HttpHeader } from '../constants/http-headers.constants';
import { Locale } from '../constants/locale.constants';
import { PAGINATION } from '../constants/pagination.constants';
import { ERROR_HTTP_STATUS, ERROR_MESSAGES } from '../errors/error-catalog';
import { ErrorCode } from '../errors/error-code.enum';

const INTRO = `
REST API системы мониторинга цен Korzinka: Mini App оператора (Telegram), админка офиса и внутренний API бота.

Машиночитаемый документ: \`${API_DOCS_JSON_PATH}\` — по нему фронтенды генерируют типы и клиента.

## Адреса и версии
- Все маршруты: \`/${API_GLOBAL_PREFIX}/v<версия>/...\`, текущая версия — \`v1\`.
- \`/${API_GLOBAL_PREFIX}/v1/app/...\` — Mini App, \`/${API_GLOBAL_PREFIX}/v1/admin/...\` — админка, \`/${API_GLOBAL_PREFIX}/v1/health\` — служебные.

## Авторизация
- **adminSession** — cookie-сессия админки после входа по логину и паролю.
- **miniAppSession** — Bearer-токен Mini App, выдаётся после проверки подписи Telegram \`initData\`.
- **serviceToken** — сервисный токен Telegram-бота в заголовке \`${HttpHeader.InternalToken}\`.

Права проверяются на сервере по роли и региону пользователя: у каждого метода админки в \`x-required-permissions\` — нужные права из матрицы (\`GET /api/v1/admin/roles/matrix\`), объект в чужом регионе — 403 \`FORBIDDEN\` с \`details.reason = region_not_allowed\`.

**Cookie-сессия админки.** \`POST /api/v1/admin/auth/login\` ставит HttpOnly cookie \`pm_admin_session\` (SameSite=Lax, Secure в production); фронтенд шлёт запросы с \`credentials: "include"\`. Сессия продлевается при активности; без «Запомнить меня» гаснет после 12 ч бездействия, с ним — через 30 дней (параметры системы).

**CSRF.** Изменяющие запросы админки (POST/PUT/PATCH/DELETE, включая вход) принимаются, только если \`Origin\` (или \`Referer\`) — адрес из CORS_ORIGINS или сам API; иначе 403 \`ORIGIN_NOT_ALLOWED\`.

**Закупочная цена и оборот** (\`purchase_price*\`, \`turnover*\`, \`sales_volume*\`) приходят только в ответах админки и только с правом \`purchase_price.view\`; в Mini App — никогда.

## Формат данных
- JSON, имена полей — \`snake_case\`.
- Дата и время — ISO 8601 со смещением (\`2026-12-05T10:15:00+05:00\`); бизнес-даты (волны, сроки промо) считаются в часовом поясе Asia/Tashkent.
- Идентификаторы — UUID.
- Единицы измерения (сум, г/кг, шт.) указаны в описании каждого поля.
- Необязательное поле может отсутствовать; \`null\` допускается только там, где это явно указано (nullable).

## Пагинация
Списки принимают \`page\` (с ${PAGINATION.FIRST_PAGE}) и \`page_size\` (по умолчанию ${PAGINATION.DEFAULT_PAGE_SIZE}, максимум ${PAGINATION.MAX_PAGE_SIZE}) и возвращают \`{ items, meta: { page, page_size, total, total_pages } }\`.

## Идемпотентность
Небезопасные операции Mini App (сохранение строки, «Актуально», загрузка фото) требуют заголовок \`${HttpHeader.IdempotencyKey}\` (UUID). Повтор запроса с тем же ключом возвращает сохранённый результат — офлайн-очередь может безопасно переотправлять изменения.

## Трассировка
Каждый ответ содержит заголовок \`${HttpHeader.RequestId}\`. Клиент может передать свой (до 128 символов: буквы, цифры, \`_ . : -\`), иначе сервер сгенерирует UUID. Указывайте его при обращении в поддержку.

## Ошибки
Все ошибки возвращаются в едином формате \`ErrorResponse\`:
\`{ code, message_ru, message_uz, message_en, details }\`. Ветвитесь по \`code\`; тексты готовы для показа пользователю.
Ошибки проверки входных данных — 422 \`VALIDATION_FAILED\` с \`details.fields\` по каждому полю.
`;

/** Описание API для OpenAPI `info.description` (Markdown), включая таблицу кодов ошибок. */
export function buildOpenApiDescription(): string {
  return `${INTRO.trim()}\n\n${buildErrorCodesTable()}\n`;
}

function buildErrorCodesTable(): string {
  const header = '| Код | HTTP | Сообщение (RU) |\n| --- | --- | --- |';
  const rows = Object.values(ErrorCode).map(
    (code) =>
      `| \`${code}\` | ${ERROR_HTTP_STATUS[code]} | ${ERROR_MESSAGES[Locale.Ru][code]} |`,
  );
  return [header, ...rows].join('\n');
}
