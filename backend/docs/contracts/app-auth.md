# Контракт: вход оператора в Mini App (S1)

Зафиксирован координатором до реализации. Mini App (WA-1.02) работает по нему на моках; бэкенд (BE-1.10) реализует его один в один и описывает в Swagger. Менять — только через координатора.

Базовый путь: `/api/v1/app`. Ошибки — единый формат `{code, message_ru, message_uz, message_en, details}`.

## Сессия

- Mini App отправляет сырую строку `initData` из Telegram (`Telegram.WebApp.initData`), бэкенд проверяет подпись токеном бота (HMAC-SHA256, алгоритм Telegram) и срок `auth_date`.
- Срок годности `auth_date` и время жизни сессии — параметры системы (`app_init_data_max_age_seconds`, предложение 24 ч; `app_session_ttl_hours`, предложение 12 ч), не константы.
- В ответ выдаётся токен сессии; дальше все запросы идут с `Authorization: Bearer <token>` (схема `miniAppSession` в Swagger). Хранится только хеш токена (`sessions`, `kind = mini_app`).
- Токен Mini App держит в памяти, не в localStorage. При перезапуске Mini App и на любой 401 `SESSION_EXPIRED` — тихий повторный вход с текущим `initData`. Если и он вернул 401 — экран «Откройте Mini App заново из бота».

## POST /auth/telegram

Тело:

```json
{ "init_data": "query_id=AAH...&user=%7B%22id%22%3A123456789%2C...%7D&auth_date=1767600000&hash=..." }
```

Ответы:

| Код | `code` | Когда | Тело / `details` |
| --- | --- | --- | --- |
| 200 | — | Подпись верна, оператор активен | `AppSession` (ниже) |
| 401 | `TELEGRAM_INIT_DATA_INVALID` | Подпись неверна, нет `hash`, `auth_date` старше параметра | `{ "reason": "signature" \| "expired" \| "malformed" }` |
| 403 | `OPERATOR_NOT_REGISTERED` | Telegram-пользователь не активировал приглашение | `{}` — экран «Войдите по ссылке-приглашению в боте» |
| 403 | `OPERATOR_REVOKED` | Доступ отключён офисом (макет StateRevoked) | `{ "contact": { "name": "…", "phone": "+998…" \| null } }` — контакт менеджера региона или суперадмина |
| 422 | `VALIDATION_FAILED` | Нет `init_data` или он длиннее 4096 символов | ошибки по полям |

## AppSession

```json
{
  "token": "pm_app_8f3c…",
  "expires_at": "2027-01-12T22:15:00+05:00",
  "operator": {
    "id": "0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a6b",
    "full_name": "Дилноза Юсупова",
    "language": "uz",
    "region": { "id": "0194a1b2-0000-7000-8000-000000000001", "name_ru": "Ташкент", "name_uz": "Toshkent", "name_en": "Tashkent" }
  }
}
```

- `language`: `ru` | `uz` | `en` или `null`, если оператор ещё не выбирал; тогда Mini App берёт язык Telegram и сохраняет выбор через `PUT /me/language`.
- Закупочная цена, оборот и любые данные других операторов в ответы `/app` не попадают никогда.

## GET /me

200 → `operator` из `AppSession`; 401 `UNAUTHORIZED` / `SESSION_EXPIRED`; 403 `OPERATOR_REVOKED` (если доступ отключили во время сессии — все сессии оператора гаснут сразу).

## PUT /me/language

Тело `{ "language": "uz" }` → 204. Тот же язык бот использует в уведомлениях (бот читает его через внутренний API).
