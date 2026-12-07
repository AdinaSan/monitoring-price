# Telegram-бот «Мониторинг цен Korzinka»

Бот отвечает за вход по приглашению и уведомления. Вся бизнес-логика живёт в бэкенде: бот вызывает его внутренний API (`/api/v1/internal/bot`, сервисный токен), а уведомления получает через Redis Streams (спринт S3).

Стек: Python 3.14, uv, aiogram 3, pydantic-settings, httpx, redis-py, structlog.

## Структура

```
bot/app/
  config/       настройки (pydantic-settings) и константы
  clients/      клиент внутреннего API бэкенда: модели, ошибки, ретраи
  handlers/     /start, контакт, /language, обработчик сбоев бэкенда
  keyboards/    клавиатуры: запрос контакта, кнопка Mini App, выбор языка
  middlewares/  определение языка пользователя
  services/     хранилища в Redis (язык, «посторонний уже получил ответ»), кнопка меню, polling и webhook
  i18n/         ключи сообщений и locales/{ru,uz,en}.json
```

### Локализация

Тексты лежат в `app/i18n/locales/*.json` (плоский словарь «ключ -> шаблон с `{параметрами}`»), в коде — только ключи `Msg`. Своя загрузка вместо Fluent: в текстах бота нет сложной грамматики, а JSON не требует дополнительных зависимостей и компилятора. При первом обращении каталоги проверяются: во всех трёх языках одинаковые ключи и одинаковые параметры. Новый текст = ключ в `app/i18n/keys.py` + запись в три файла (иначе бот не запустится, а тест упадёт). Узбекский — латиница по новому алфавиту (12.2026): Ö, Ğ, Ş, Ç вместо oʻ, gʻ, sh, ch; тутуқ `ʼ` (U+02BC) в «maʼlumot».

Язык пользователя: сохранённый выбор (Redis, `bot:lang:<telegram_id>`) -> `language_code` Telegram -> `DEFAULT_LANGUAGE`.

## Быстрый старт

```bash
cd bot
uv sync
cp .env.example .env     # заполнить BOT_TOKEN, BACKEND_*, MINI_APP_URL
uv run python -m app
```

Нужен Redis (`REDIS_URL`). Контракт внутреннего API (заголовок `X-Internal-Token`, эндпоинты, исходы активации) — в [docs/internal-api.md](docs/internal-api.md). Если бэкенд недоступен, бот отвечает «Что-то пошло не так» и пишет ошибку в лог.

### Вход по приглашению

`/start <токен>` -> кнопка «Поделиться номером» (FSM в Redis) -> свой контакт уходит в `POST /activate`. Посторонний без приглашения получает «доступ только по приглашению» один раз (флаг в Redis с TTL `STRANGER_REPLY_TTL_SECONDS`), дальше бот молчит.

## Тестовый бот в BotFather

1. Открыть [@BotFather](https://t.me/BotFather), команда `/newbot`.
2. Указать имя (например, «Мониторинг цен DEV») и username, оканчивающийся на `bot` (например, `korzinka_price_dev_bot`).
3. Скопировать выданный токен в `BOT_TOKEN` файла `bot/.env`. Токен — секрет, в репозиторий не попадает (`.env` в `.gitignore`).
4. Для разработки использовать **отдельного** тестового бота, не боевого.
5. Опционально: `/setdescription`, `/setuserpic`, `/setcommands` (`language` — «Язык / Til / Language»).

### Кнопка меню Mini App

При каждом старте бот сам вызывает `setChatMenuButton` (`MenuButtonWebApp`) с адресом `MINI_APP_URL` и подписью «Задания» (на `DEFAULT_LANGUAGE`). Настраивать кнопку в BotFather не нужно. Адрес должен быть `https`; для локальной разработки Mini App — туннель (ngrok, cloudflared). Если адрес Mini App для теста не готов, укажите любой `https://`-адрес.

## Режимы запуска

### polling (разработка)

`BOT_MODE=polling` (по умолчанию). При старте бот снимает webhook и опрашивает Telegram. `Ctrl+C` / `SIGTERM` останавливают бота штатно: допроцессируются текущие обновления, закрываются соединения.

### webhook (прод)

```
BOT_MODE=webhook
WEBHOOK_BASE_URL=https://bot.example.com
WEBHOOK_PATH=/telegram/webhook
WEBHOOK_SECRET=<случайная строка A-Za-z0-9_- до 256 символов>
WEBHOOK_PORT=8080
```

- Бот поднимает aiohttp-сервер (`WEBHOOK_HOST:WEBHOOK_PORT`) и регистрирует `WEBHOOK_BASE_URL + WEBHOOK_PATH` в Telegram с `secret_token`.
- Запросы без верного заголовка `X-Telegram-Bot-Api-Secret-Token` получают 401.
- `GET /health` (`HEALTH_PATH`) -> `{"status": "ok"}` для проверок живости.
- На `SIGTERM`/`SIGINT` сервер перестаёт принимать запросы и ждёт текущие до `SHUTDOWN_TIMEOUT_SECONDS`. Webhook в Telegram при остановке не снимается, чтобы при перезапуске не терять обновления.
- TLS завершается на reverse proxy (nginx, Caddy), Telegram принимает порты 443, 80, 88, 8443.

## Переменные окружения

Полный список с комментариями — `.env.example`. Обязательные: `BOT_TOKEN`, `BACKEND_API_URL`, `BACKEND_SERVICE_TOKEN`, `MINI_APP_URL`; в webhook-режиме ещё `WEBHOOK_BASE_URL` и `WEBHOOK_SECRET`.

## Клиент бэкенда

`app/clients/backend.py`: httpx AsyncClient, заголовок `X-Internal-Token: <BACKEND_SERVICE_TOKEN>`, таймаут и число повторов из конфига. Повторяются сетевые ошибки и 502/503/504 (экспоненциальная пауза), остальные ответы — нет. Ошибка в едином формате `{code, message_ru, message_uz, message_en, details}` превращается в `BackendApiError` (`status_code`, `body.message(язык)`), недоступность бэкенда — в `BackendUnavailableError`. Методы: `check_invitation`, `activate`, `get_user_status`, `save_language`, `mark_blocked`; пути и модели — контракт для BE-1.12 (`docs/internal-api.md`).

## Уведомления из outbox (Redis Streams)

Бэкенд пишет в поток `pm:bot:outbox` (`BOT_OUTBOX_STREAM`), бот читает группой `bot`. Контракт полей и типов — `backend/docs/contracts/realtime-events.md`. Код — `app/services/outbox/`; запускается фоновой задачей рядом с polling/webhook и останавливается вместе с ботом (`BOT_OUTBOX_ENABLED=false` отключает).

- **Чтение:** `XREADGROUP` (блокировка `BOT_OUTBOX_BLOCK_MS`, пачка `BOT_OUTBOX_BATCH_SIZE`), группа создаётся с `MKSTREAM` и читает с начала потока. Имя потребителя — `BOT_OUTBOX_CONSUMER` (по умолчанию hostname; у реплик должны различаться). Записи обрабатываются параллельными задачами, но не более `BOT_OUTBOX_MAX_IN_FLIGHT`.
- **Повторы:** счётчик неудачных попыток хранится в Redis (`<поток>:attempts:<id>`), а не берётся из `times_delivered` в XPENDING: тот растёт и от падений реплик, и от XAUTOCLAIM. Пауза между попытками `BOT_OUTBOX_RETRY_DELAY_SECONDS`, удваивается. После `BOT_OUTBOX_MAX_ATTEMPTS` запись копируется в `pm:bot:outbox:dead` с полями `reason`, `attempts`, `error`, `failed_at`, затем `XACK`.
- **Причины dead-letter:** `invalid_message` (не прошла проверка полей), `invalid_payload`, `unknown_type`, `max_attempts`, `telegram_bad_request` (например, chat not found), `telegram_forbidden` (кроме блокировки бота).
- **Идемпотентность:** после успешной отправки ставится ключ `<поток>:done:<id>` с TTL `BOT_OUTBOX_IDEMPOTENCY_TTL_SECONDS`; повторная запись с тем же `id` только подтверждается. Падение между отправкой и ключом (доли секунды) может дать один дубль — выбран at-least-once.
- **Reclaim:** при старте бот дочитывает свои неподтверждённые записи, а каждые `BOT_OUTBOX_RECLAIM_INTERVAL_SECONDS` `XAUTOCLAIM` забирает записи, простаивающие в PEL дольше `BOT_OUTBOX_RECLAIM_IDLE_MS` (упавшие реплики). Записи, которые бот сам сейчас обрабатывает, пропускаются.
- **Остановка:** флаг останова прерывает паузы повторов; недоставленные записи остаются в PEL и будут подобраны при следующем запуске. Ожидание — до `SHUTDOWN_TIMEOUT_SECONDS`.
- **Лимиты Telegram:** `TELEGRAM_GLOBAL_RATE_PER_SECOND` (30/с) и `TELEGRAM_CHAT_INTERVAL_SECONDS` (1 с на чат) — `app/services/outbox/limiter.py`. `429 RetryAfter` ставит общую паузу, повтор не тратит попытку (до `TELEGRAM_RETRY_AFTER_MAX_WAITS` раз подряд).
- **Бот заблокирован** (403 `bot was blocked by the user`): `POST /internal/bot/users/{telegram_id}/blocked` (`docs/internal-api.md`, п. 5), затем `XACK` без повторов.
- **Новый тип уведомления:** класс `PayloadHandler` в `outbox/handlers/` (модель payload + `render`), строка в `handlers/registry.py`, тексты во всех трёх локалях и ключи в `Msg`. Время в сообщениях — `DISPLAY_TIMEZONE` (Asia/Tashkent). Кнопки с `startapp=task_<id>`: задайте `MINI_APP_DIRECT_LINK` (`https://t.me/<бот>/<app>`), иначе кнопка открывает `MINI_APP_URL?startapp=…`.

## Проверки

```bash
uv run ruff check
uv run ruff format --check
uv run mypy app
uv run pytest
```

## Docker, логи, Sentry, healthcheck (BOT-6.02)

- **Образ:** `bot/Dockerfile` (multi-stage: `uv sync --frozen --no-dev` -> slim-образ только с venv, непривилегированный пользователь `bot`, uid 10001). Сборка: `docker build -t pm-bot bot`. В составе стека — `docker/docker-compose.prod.yml`, инструкция — `docs/deploy.md`.
- **Логи:** structlog, в образе `LOG_FORMAT=json` (одна JSON-строка на запись с полями `timestamp`, `level`, `event`, `service=bot`).
- **Sentry:** `SENTRY_DSN` пуст -> отправка выключена (no-op, пакет не инициализируется). Заданный DSN включает отправку необработанных ошибок aiogram/asyncio и записей `log.error(..., exc_info=...)`; `SENTRY_ENVIRONMENT`, `SENTRY_RELEASE`, `SENTRY_TRACES_SAMPLE_RATE` настраивают окружение, релиз и долю трассировок. Персональные данные в Sentry не отправляются.
- **Healthcheck:** работающий бот каждые `LIVENESS_INTERVAL_SECONDS` обновляет файл `LIVENESS_FILE`, `python -m app.healthcheck` возвращает 0, если файл не старше `LIVENESS_MAX_AGE_SECONDS`. Так проверяются и polling, и webhook; недоступность бэкенда healthcheck не ломает (она видна по статусу «онлайн» в админке, BOT-4.06).
