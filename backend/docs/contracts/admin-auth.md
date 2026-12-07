# Контракт: вход в админку (S1)

Зафиксирован координатором до реализации. Админка работает по нему на моках; бэкенд (BE-1.03…BE-1.06) реализует его один в один и описывает в Swagger. Менять контракт — только через координатора.

Базовый путь: `/api/v1/admin`. Ошибки — единый формат `{code, message_ru, message_uz, message_en, details}`.

## Сессия

- Cookie `pm_admin_session`: `HttpOnly`, `Secure` (в prod), `SameSite=Lax`, `Path=/`.
- Без «Запомнить меня» — сессионная cookie, сессия гаснет после 12 ч бездействия.
- С «Запомнить меня» — cookie на 30 дней, сессия продлевается при активности.
- Сроки — параметры системы, не константы фронтенда.
- Запросы фронтенда идут с `credentials: "include"` (в `@pm/api-client` это `auth: "cookie"`).

## POST /auth/login

Тело:

```json
{ "login": "d.yusupova", "password": "••••••••", "remember": true }
```

- `login` — строка 3–64 символа, без учёта регистра (логин или e-mail, как заведёт суперадмин).
- `password` — строка 1–128 символов.
- `remember` — boolean, по умолчанию `false`.

Ответы:

| Код | `code` | Когда | `details` |
| --- | --- | --- | --- |
| 200 | — | Вход выполнен, ставится cookie | тело — `Me` (ниже) |
| 401 | `AUTH_INVALID_CREDENTIALS` | Неверный логин или пароль (не уточняем, что именно) | `{ "attempts_left": 3 }` |
| 429 | `AUTH_LOCKED` | 5 неудачных попыток подряд — блокировка на 15 мин; заголовок `Retry-After` в секундах | `{ "locked_until": "2027-01-12T10:15:00+05:00", "retry_after_seconds": 840 }` |
| 403 | `AUTH_ACCESS_DENIED` | Учётная запись отключена или без роли офиса | `{ "reason": "disabled" \| "no_role", "contact": { "name": "Азиз Каримов", "email": "a.karimov@korzinka.uz", "phone": "+998901234567" } }` |
| 422 | `VALIDATION_FAILED` | Тело не прошло валидацию | ошибки по полям |

Контакт суперадмина берётся из параметров системы; `phone` может быть `null`.

## POST /auth/logout

204, cookie удаляется. Без сессии — тоже 204.

## GET /me

200 → `Me`; 401 `UNAUTHORIZED` (нет сессии) или `SESSION_EXPIRED` (сессия истекла). На любой 401 админка уходит на экран входа с возвратом на исходный адрес.

## Me

```json
{
  "id": "0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a6b",
  "login": "d.yusupova",
  "full_name": "Дилноза Юсупова",
  "email": "d.yusupova@korzinka.uz",
  "role": "manager",
  "language": "ru",
  "all_regions": false,
  "regions": [
    { "id": "0194a1b2-0000-7000-8000-000000000001", "name_ru": "Ташкент", "name_uz": "Toshkent", "name_en": "Tashkent" }
  ],
  "permissions": ["dashboard.view", "review.view", "review.edit", "photos.view", "export.create", "operators.view"]
}
```

- `role`: `manager` | `approver` | `super` (оператор в админку не входит).
- `language`: `ru` | `uz` | `en` — язык интерфейса из профиля.
- `all_regions: true` — доступ ко всем регионам (суперадмин), тогда `regions` — полный список.
- `permissions` — плоский список прав из матрицы BE-1.06. Админка показывает разделы и кнопки только по нему, но права всё равно проверяет сервер.

Дополнения BE-2.15 (только новые поля, существующие не менялись):

- `created_at` — ISO-дата создания учётной записи.
- `auth_method` — способ входа, сейчас всегда `"password"`.
- `notification_subscriptions` — подписки на письма `[{ "event": "export_ready", "channel": "email", "enabled": true }]` по событиям `rows_pending_review`, `wave_collected`, `export_ready`, `operator_login_denied`; без явного выбора `enabled: true`.

## PATCH /me

Тело (все поля необязательны): `{ "language": "uz", "notification_subscriptions": [{ "event": "export_ready", "enabled": false }] }`. Ответ 200 — обновлённый `Me`; доступно любой офисной роли, только про себя; пишется в аудит.

## Сеансы сотрудников (суперадмин, `users.manage`)

- `GET /users/{id}/sessions` — действующие сеансы сотрудника (формат как у `GET /me/sessions`).
- `DELETE /users/{id}/sessions` — завершить все, ответ `{ "revoked_count": n }`.
- `DELETE /users/{id}/sessions/{sessionId}` — завершить один, 204; чужой или завершённый — 404.

`GET /users` возвращает дополнительно `meta.role_counts: { manager, approver, super }` — число сотрудников по ролям с теми же фильтрами, но без фильтра `role`.

## Права (начальный набор)

| Право | Что открывает |
| --- | --- |
| `dashboard.view` | Дашборд |
| `review.view` | Проверка — просмотр |
| `review.edit` | Принять, поправить цену, вернуть, «Спасибо», передать на утверждение |
| `review.approve` | Утвердить маркет |
| `photos.view` | Фото |
| `export.create` | Экспорт |
| `indexes.view` | Индексы (этап 3) |
| `operators.view` | Операторы — просмотр |
| `operators.manage` | Приглашения, назначения, отвязка |
| `settings.manage` | Настройки: справочник, корзины, маркеты, параметры, промо, бот |
| `users.manage` | Роли и сотрудники офиса |
| `purchase_price.view` | Закупочная цена и оборот (BE-1.07) |
