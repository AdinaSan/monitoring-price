# Локальная инфраструктура разработки

Docker Compose поднимает зависимости бэкенда для локальной разработки: PostgreSQL, Redis и Mailpit. Файл: `docker/docker-compose.dev.yml`, project name: `price-monitoring`.

## Сервисы

| Сервис | Образ | Порт на хосте | Назначение |
| --- | --- | --- | --- |
| `postgres` | `postgres:19` | `5432` | основная БД `price_monitoring` |
| `redis` | `redis:8` | `6379` | очереди BullMQ, кэш; включён AOF (`appendonly yes`) |
| `mailpit` | `axllent/mailpit:v1.34.1` | `1025` (SMTP), `8025` (веб-интерфейс) | перехват писем в разработке |

Все порты публикуются только на `127.0.0.1`.

## Доступы и строки подключения

| Что | Значение |
| --- | --- |
| PostgreSQL | `postgres://pm:pm@localhost:5432/price_monitoring` (пользователь `pm`, пароль `pm`, часовой пояс `Asia/Tashkent`) |
| Redis | `redis://localhost:6379` (без пароля) |
| SMTP | host `localhost`, порт `1025`, без TLS и авторизации |
| Mailpit UI | http://localhost:8025 |

Письма, отправленные бэкендом на `localhost:1025`, не уходят в реальную почту — они видны в Mailpit UI.

## Переменные окружения

Значения по умолчанию заданы в compose-файле через `${VAR:-default}`. Чтобы их переопределить, скопируйте `docker/.env.example` в `docker/.env` (сам `.env` в репозиторий не коммитится). Compose читает `docker/.env` автоматически.

## Команды

Из корня репозитория:

| Команда | Что делает |
| --- | --- |
| `bun run infra:up` | поднимает сервисы в фоне и ждёт, пока все healthy (`up -d --wait`) |
| `bun run infra:ps` | статус контейнеров и healthcheck |
| `bun run infra:logs` | логи всех сервисов (follow, `Ctrl+C` — выход) |
| `bun run infra:down` | останавливает контейнеры, данные сохраняются |
| `bun run infra:reset` | останавливает контейнеры и **удаляет тома** — полный сброс БД и Redis |

Проверка конфигурации без запуска:

```bash
docker compose -f docker/docker-compose.dev.yml config
```

## Данные

Данные PostgreSQL и Redis хранятся в именованных томах `postgres-data` и `redis-data`. Они переживают `infra:down`, но удаляются `infra:reset`. Миграции и сиды БД в этом compose-файле не запускаются — это делает бэкенд.

## Почта в проде

В проде письма отправляются через SMTP Gmail:

- сервер `smtp.gmail.com`, порт `465` (SSL/TLS);
- нужен аккаунт с включённой двухэтапной аутентификацией и паролем приложения (обычный пароль аккаунта не подходит);
- лучше использовать Google Workspace: лимит примерно 2000 писем в сутки против 500 у обычного аккаунта Gmail.

Локально Mailpit заменяет этот SMTP, поэтому пароль приложения в разработке не нужен.

## Production-стек

Файлы для сервера лежат рядом с dev-инфраструктурой. Пошаговая установка — в [docs/deploy.md](../docs/deploy.md).

| Файл | Назначение |
| --- | --- |
| `docker-compose.prod.yml` | PostgreSQL, Redis, миграции, backend, бот, Caddy (HTTPS + SPA), бэкапы |
| `.env.prod.example` | шаблон всех переменных; рабочий файл `docker/.env.prod` создаётся командой `docker/prod.sh init` |
| `prod.sh` | обёртка `docker compose` с нужными `--env-file` и `-f` |
| `caddy/` | `Caddyfile` и `Dockerfile` образа web (Caddy + собранные админка и Mini App) |
| `backup/` | скрипты бэкапа, восстановления и проверки восстановления |

Образы собираются из исходников на сервере (`docker/prod.sh up -d --build`); версии PostgreSQL и Redis те же, что в разработке (`19` и `8`).

### Чем отличаются окружения

| | dev | stage (тестовый VPS) | prod (сервер IT Korzinka) |
| --- | --- | --- | --- |
| Как запускается | `bun run infra:up` + `bun run dev` в проектах | `docker/prod.sh up -d --build` | то же |
| Конфигурация | `docker/.env`, `backend/.env`, `bot/.env` (локальные дефолты) | `docker/.env.prod` | `docker/.env.prod` |
| Домены | `localhost:5173/5174` | тестовые домены или поддомены | боевые домены Korzinka |
| HTTPS | нет | Caddy, Let's Encrypt | Caddy, Let's Encrypt (или свой сертификат) |
| Почта | Mailpit, письма не уходят наружу | реальный SMTP | SMTP Korzinka / Gmail Workspace |
| Бот | тестовый, polling | отдельный тестовый, webhook | боевой, webhook |
| `API_DOCS_ENABLED` | `true` | `true` | `false` |
| `SENTRY_ENVIRONMENT` | — | `staging` | `production` |
| Данные | демо-сид из Excel | сид справочников, тестовые данные вручную | только сид справочников и суперадмин |

Один и тот же стек поднимается на любом Linux-сервере с Docker: всё, что зависит от места (домены, пароли, почта, токены), задаётся только в `docker/.env.prod`.
