# Контракт: живые события и outbox бота (S3)

Зафиксирован координатором. Источник — доменные события `backend/src/common/events/domain-events.ts` (`DomainEventBus`, публикация после коммита).

## SSE

- `GET /api/v1/app/events` (Bearer Mini App) и `GET /api/v1/admin/events` (cookie админки), `Content-Type: text/event-stream`.
- Комментарий-пульс `: ping` каждые 25 с (параметр/константа), чтобы прокси не рвали соединение.
- Возобновление по `Last-Event-ID` не обязательно: после переподключения клиент перезапрашивает данные (TanStack Query `invalidate`).
- Несколько инстансов бэкенда: события между ними идут через Redis pub/sub (канал из env); без Redis — только в пределах процесса.

| `event:` | `data:` (JSON) | Кому |
| --- | --- | --- |
| `row.changed` | `{ "task_id", "row_id", "status", "version" }` | оператору — по своим заданиям; офису — по своим регионам |
| `task.changed` | `{ "task_id", "wave_id", "status" }` | так же |
| `task.locked` | `{ "task_id", "wave_id", "expires_at", "locked_by_name" }` | офису по региону; операторам волны региона (свободные маркеты) |
| `task.released` | `{ "task_id", "wave_id", "reason" }` | так же; оператору — если это его блокировка (`reason`: `released`, `expired`, `unlocked_by_office`, `operator_disabled`, `wave_closed`, `finished`) |

## Outbox уведомлений бота — Redis Streams

- Поток `pm:bot:outbox` (имя — env `BOT_OUTBOX_STREAM`), группа потребителей `bot`. Бэкенд пишет `XADD`, бот читает `XREADGROUP`, подтверждает `XACK`.
- Поля записи: `id` (uuid события), `type`, `telegram_id`, `language` (`ru`/`uz`/`en`), `payload` (JSON-строка), `created_at` (ISO).
- Ошибка доставки — повтор до `BOT_OUTBOX_MAX_ATTEMPTS` (5) с паузой; затем запись уходит в `pm:bot:outbox:dead` с причиной.
- Идемпотентность: бот хранит обработанные `id` (Redis SET с TTL) и не шлёт дубль.
- Бот заблокирован пользователем (Telegram 403) → бот вызывает `POST /api/v1/internal/bot/users/{telegram_id}/blocked` (сервисный токен), бэкенд помечает и не пишет ему в outbox, пока пользователь не напишет боту снова: на `/start` известного пользователя бот вызывает `DELETE /api/v1/internal/bot/users/{telegram_id}/blocked`. Оба вызова идемпотентны; 404 — аккаунт не привязан (бот считает успехом).

| `type` | Когда | `payload` |
| --- | --- | --- |
| `task.assigned` | создана волна и оператору назначены маркеты (одно сообщение на оператора на волну) | `{ "wave_number": "2026-W51", "basket_name": "KVI", "deadline": "2027-01-14T00:00:00+05:00", "tasks": [{ "task_id", "store_name" }] }` |
| `lock.reminder` (S4) | за 15 мин до автоосвобождения | `{ "task_id", "store_name", "expires_at" }` |
| `rows.returned` (S5) | офис вернул строки на доработку (одно сообщение на действие) | `{ "task_id", "store_name", "count", "rows": [{ "row_id", "sku_name", "reason", "comment" }] }`; `reason` — `photo`, `price`, `analog`, `other` |
| `collection.summary` (S4) | сбор завершён | `{ "store_name", "done", "total", "photos", "warnings" }` |
| `thanks.digest` (BE-4.08) | после `thanks_digest_time` (19:00, APP_TZ), одно в день, только если офис сегодня сказал оператору спасибо | `{ "date": "2026-12-07", "accepted", "thanks" }` — сколько строк оператора (по `entered_by`) офис принял за день и сколько раз поблагодарил |
| `operator.unlinked` (BOT-6.01) | офис отвязал Telegram оператора («Отвязать Telegram»); ставится в той же транзакции, что и отвязка, если у оператора есть Telegram и бот не заблокирован | `{}` — системное сообщение «доступ закрыт» на языке оператора, без шаблона в админке и без кнопок |

Тексты сообщений бот берёт из своих шаблонов RU/UZ/EN (с S4 — из админки, BOT-4.05); кнопка «Открыть» ведёт в Mini App с `startapp=task_<task_id>`.
