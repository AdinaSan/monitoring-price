# Развёртывание «Мониторинг цен Korzinka»

Инструкция для тестового сервера (Contabo VPS, Linux + Docker). Работа с системой после запуска — ежедневные проверки, обновления, смена секретов, частые сбои — в [operations.md](operations.md). Тот же стек потом поднимается на сервере IT Korzinka в Узбекистане: все различия — только в файле `docker/.env.prod`.

## Что разворачивается

Один `docker compose`-стек (`docker/docker-compose.prod.yml`), управляется скриптом `docker/prod.sh`:

| Сервис | Что делает | Наружу |
| --- | --- | --- |
| `web` | Caddy: HTTPS (Let's Encrypt), раздаёт админку и Mini App, проксирует `/api` в backend | порты 80 и 443 |
| `backend` | NestJS API, SSE, фоновые задачи | нет |
| `migrate` | одноразово применяет миграции БД перед стартом backend | нет |
| `bot` | Telegram-бот (webhook или polling) | через Caddy, путь webhook |
| `postgres` | PostgreSQL 19, том `postgres-data` | нет |
| `redis` | Redis 8 с паролем и AOF, том `redis-data` | нет |
| `backup` | ежедневный бэкап БД и файлов, хранение 30 дней | нет |

Три домена:

| Переменная | Что обслуживает |
| --- | --- |
| `ADMIN_DOMAIN` | админка офиса; `/api` проксируется на тот же домен (cookie-сессия работает без кросс-доменных настроек) |
| `APP_DOMAIN` | Telegram Mini App оператора; `/api` тоже на том же домене |
| `API_DOMAIN` | «чистый» API: временные ссылки на фото в xlsx-выгрузках, документация (если включена), webhook бота |

Снаружи закрыты (Caddy отвечает 404): `/api/v1/health/ready` (раскрывает состояние БД, Redis, диска) и `/api/v1/internal/*` (внутренний API бота — бот ходит в backend напрямую по сети docker). Публично доступна только проверка живости `/api/v1/health`.

## 1. Что нужно заранее

- Сервер: Ubuntu 22.04/24.04 или Debian 12, 2 vCPU, 4 ГБ RAM, 40 ГБ диска (Contabo Cloud VPS S и выше). Доступ по SSH с правами root или sudo.
- Три домена или поддомена (см. таблицу выше). Можно взять любой домен владельца, например `pm-admin.example.com`, `pm-app.example.com`, `pm-api.example.com`.
- Доступ к репозиторию на GitHub с сервера (deploy key только на чтение или personal access token).
- Telegram-бот и SMTP — в разделе «Доступы» в конце документа.

Установка Docker и базовая защита (один раз, на сервере):

```bash
# Docker Engine и compose-плагин (официальный скрипт Docker)
curl -fsSL https://get.docker.com | sh
docker --version && docker compose version

# Брандмауэр: только SSH, HTTP и HTTPS
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw enable
```

Docker сам публикует порты в обход ufw, поэтому compose-файл открывает только 80 и 443 у контейнера `web`; PostgreSQL и Redis порты наружу не публикуют вовсе.

## 2. DNS

У регистратора доменов создайте три записи `A` (и `AAAA`, если у сервера есть IPv6) на публичный IP сервера:

| Имя | Тип | Значение |
| --- | --- | --- |
| `ADMIN_DOMAIN` | A | IP сервера |
| `APP_DOMAIN` | A | IP сервера |
| `API_DOMAIN` | A | IP сервера |

Для тестового сервера без своего домена подходят имена [sslip.io](https://sslip.io): любой поддомен вида `<имя>.<IP-через-дефисы>.sslip.io` уже указывает на этот IP, записи создавать не нужно (например `pm-admin.169-58-158-98.sslip.io`).

Дождитесь распространения (проверка: `dig +short <домен>` возвращает IP сервера). Пока DNS не обновился, Let's Encrypt не выпустит сертификат, а при повторных неудачах включает временные ограничения.

## 3. Клонирование и настройка

```bash
git clone <адрес-репозитория> /opt/price-monitoring
cd /opt/price-monitoring

docker/prod.sh init          # создаёт docker/.env.prod, секреты генерируются автоматически
nano docker/.env.prod        # заполните все значения CHANGE_ME
```

`init` сам генерирует `POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `INTERNAL_API_TOKEN`, `FILE_URL_SECRET` и `BOT_WEBHOOK_SECRET`. Остальное заполняется вручную (домены, почта ACME, SMTP, токен бота, суперадмин) — полный список в конце документа. Пока в файле остаётся `CHANGE_ME`, `docker/prod.sh` откажется запускать стек.

Файл создаётся с правами `600`. Не коммитьте его и не пересылайте в чатах: в нём пароли.

Для тестового сервера рекомендуем: `API_DOCS_ENABLED=true` (документация API на `https://<API_DOMAIN>/api/docs`), `SENTRY_ENVIRONMENT=staging`. Таблица отличий dev / stage / prod — в [docker/README.md](../docker/README.md).

Любые другие переменные backend (их список — `backend/.env.example`) можно положить в необязательный файл `docker/.env.backend.extra` в формате `KEY=value`.

### Если порты 80 и 443 уже заняты другим прокси

На сервере может уже работать другой проект со своим Caddy или nginx (так на тестовом Contabo: Caddy проекта finance). Тогда HTTPS держит он, а наш `web` работает за ним только по HTTP:

1. Узнайте docker-сеть внешнего прокси: `docker inspect <контейнер-прокси> --format '{{json .NetworkSettings.Networks}}'`.
2. В `docker/.env.prod` задайте `BEHIND_PROXY_NETWORK=<имя сети>` и `TRUST_PROXY_HOPS=2`. `docker/prod.sh` сам подключит `docker/docker-compose.behind-proxy.yml`: сервис `pm-web` не публикует порты, слушает HTTP и доступен внешнему прокси по имени `pm-web`. Имена наших сервисов в чужой сети не должны совпадать с именами сервисов соседнего проекта (например, `web`): Docker DNS отдаст оба контейнера по очереди.
3. Добавьте во внешний Caddy блок с тремя доменами и перезагрузите его конфиг без перезапуска (`docker exec <контейнер> caddy reload --config /etc/caddy/Caddyfile`):

```caddy
pm-admin.example.com, pm-app.example.com, pm-api.example.com {
	reverse_proxy pm-web:80 {
		flush_interval -1
	}
}
```

`flush_interval -1` нужен для живых событий (SSE). Сертификаты выпускает внешний прокси; заголовки безопасности и CSP по-прежнему ставит наш `web`.

## 4. Telegram-бот

1. В [@BotFather](https://t.me/BotFather): `/newbot`, имя и username (оканчивается на `bot`). Токен — в `TELEGRAM_BOT_TOKEN`, username без `@` — в `TELEGRAM_BOT_USERNAME`.
2. Для боевого сервера — отдельный бот, не тот, что используется в разработке.
3. Webhook настраивать вручную не нужно: в режиме `BOT_MODE=webhook` бот сам регистрирует `https://<API_DOMAIN>/telegram/webhook` с секретом `BOT_WEBHOOK_SECRET` при каждом старте, а кнопку меню Mini App ставит на `https://<APP_DOMAIN>`.
4. Если входящие соединения от Telegram недоступны (закрытая сеть, домен ещё не готов), поставьте `BOT_MODE=polling`: бот сам опрашивает Telegram, webhook не нужен.
5. Необязательно: в BotFather `/newapp` для прямой ссылки на Mini App; полученную ссылку `t.me/<бот>/<короткое имя>` укажите в `MINI_APP_DIRECT_LINK`.

Проверка webhook (токен подставьте свой, команду не сохраняйте в историю shell):

```bash
curl -s "https://api.telegram.org/bot<ТОКЕН>/getWebhookInfo"
```

В ответе `url` должен совпадать с `https://<API_DOMAIN>/telegram/webhook`, а `last_error_message` — отсутствовать.

## 5. Первый запуск

```bash
cd /opt/price-monitoring
docker/prod.sh up -d --build     # сборка образов занимает 5-10 минут
docker/prod.sh ps                # все сервисы должны стать healthy (migrate — Exited 0)
docker/prod.sh logs -f pm-web backend
```

Порядок запуска задан зависимостями: PostgreSQL и Redis → `migrate` (миграции БД) → `backend` → `bot`. Миграции применяются автоматически при каждом `up`, повторный запуск безопасен.

Проверка:

```bash
curl -fsS https://<API_DOMAIN>/api/v1/health            # {"status":"ok",...}
curl -s -o /dev/null -w "%{http_code}\n" https://<API_DOMAIN>/api/v1/health/ready   # 404: закрыт снаружи
```

Откройте `https://<ADMIN_DOMAIN>` — должна загрузиться страница входа.

### Справочники и суперадмин

Первичное наполнение (регионы, 120 городов, типы акций, параметры системы) и создание первого суперадмина делает сид. Он берёт логин и пароль из `SEED_SUPERADMIN_EMAIL` и `SEED_SUPERADMIN_PASSWORD` (пароль не короче 12 символов):

```bash
docker/prod.sh run --rm seed
```

Сид идемпотентен: справочники не дублируются, существующему пользователю пароль не меняется. В production демо-данные из Excel не загружаются. Войдите в админку логином (почтой) и паролем из env, сразу смените пароль в профиле, затем удалите `SEED_SUPERADMIN_*` из `docker/.env.prod`.

Каталог товаров, корзины, маркеты и операторов дальше загружаются из админки (импорт xlsx).

## 6. Обновление

```bash
cd /opt/price-monitoring
git pull
docker/prod.sh up -d --build
docker/prod.sh ps
```

Compose пересоберёт изменившиеся образы, `migrate` применит новые миграции, потом перезапустятся только изменившиеся сервисы. Перед обновлением, которое меняет схему БД, сделайте внеочередной бэкап (раздел 7).

Откат: `git checkout <предыдущий-коммит>` и `docker/prod.sh up -d --build`. Миграции назад автоматически не откатываются: если версия содержала миграцию, восстановите БД из бэкапа, сделанного перед обновлением.

## 7. Бэкапы и восстановление

### Что и как делается

Выбран отдельный контейнер `backup`, а не cron на хосте: он поднимается тем же `docker/prod.sh up -d`, работает одинаково на любом сервере и не требует настройки хоста.

- Ежедневно в `BACKUP_SCHEDULE_HOUR` (по умолчанию 03:00 по `TZ`) делается:
  - `pg_dump` в custom-формате (`db_<ГГГГММДД_ЧЧММСС>.dump`), с проверкой, что дамп читается `pg_restore`;
  - архив тома с файлами — фото и xlsx-выгрузки (`storage_<метка>.tar.gz`);
  - файлы `.sha256` с контрольными суммами.
- Копии лежат на хосте в `BACKUP_DIR` (по умолчанию `/var/backups/price-monitoring`) и хранятся `BACKUP_RETENTION_DAYS` суток (30), старые удаляются автоматически.
- Первый бэкап создаётся сразу при первом запуске: так видно, что связка с БД работает.
- Статус: `docker/prod.sh ps` (healthcheck `backup` проверяет, что последний успешный бэкап не старше 36 часов), `docker/prod.sh logs backup`.
- Внеочередной бэкап: `docker/prod.sh exec backup /scripts/backup.sh`.

Копии на том же диске не защищают от потери сервера. Настройте копирование за пределы сервера, например раз в сутки с другой машины:

```bash
rsync -a --delete-after root@<сервер>:/var/backups/price-monitoring/ /путь/к/копиям/
```

или `rclone sync` в любое S3-хранилище. На сервере IT Korzinka копии складываются на их систему резервного копирования.

### Восстановление

```bash
cd /opt/price-monitoring
ls -lh /var/backups/price-monitoring                                      # выбрать копию

docker/prod.sh stop backend bot                                           # остановить запись в БД
docker/prod.sh run --rm restore                                           # пробный запуск: только покажет, что будет восстановлено
docker/prod.sh run --rm restore --yes                                     # последняя копия: БД и файлы
docker/prod.sh run --rm restore --yes db_20261201_030000.dump storage_20261201_030000.tar.gz   # конкретная копия
docker/prod.sh run --rm restore --yes --db-only                           # только БД
docker/prod.sh up -d                                                      # запустить всё обратно
```

`restore` пересоздаёт базу данных и заменяет содержимое тома файлов. После запуска `migrate` проверит, что схема актуальна.

### Проверка восстановления (раз в неделю и после любых изменений бэкапа)

Бэкап, который ни разу не восстанавливали, нельзя считать рабочим. Проверка не трогает рабочую базу: последний дамп разворачивается во временную БД `<имя>_restore_check`, проверяется и удаляется.

```bash
docker/prod.sh run --rm restore-check
```

Скрипт проверяет контрольную сумму, выполняет `pg_restore`, убеждается, что в БД есть таблицы, записи миграций, пользователи и регионы, и что архив файлов читается. Успех — строка `OK: копия ... восстанавливается` и код возврата 0.

Раз в квартал делайте полную репетицию: на отдельной машине поднимите стек (разделы 1-5), остановите backend и bot, выполните `restore --yes` с копией из хранилища вне сервера, запустите стек и убедитесь, что вход в админку и фото работают.

## 8. Логи и диагностика

```bash
docker/prod.sh ps                         # состояние и healthcheck
docker/prod.sh logs -f --tail 200 backend # логи (JSON, pino); также: bot, pm-web, postgres, redis, backup
docker/prod.sh logs --since 1h migrate    # результат миграций
docker/prod.sh exec postgres psql -U pm price_monitoring     # консоль БД
docker stats --no-stream                  # потребление памяти и CPU
```

Логи каждого контейнера ротируются автоматически (5 файлов по 10 МБ). Access-логи Caddy (JSON) — в `docker/prod.sh logs pm-web`.

Частые проблемы:

| Симптом | Причина и решение |
| --- | --- |
| Браузер не доверяет сертификату или `pm-web` пишет ошибки ACME | DNS ещё не указывает на сервер или закрыт порт 80/443. Проверьте `dig`, `ufw status`, `docker/prod.sh logs pm-web` |
| `backend` в статусе unhealthy | `docker/prod.sh logs backend`: чаще всего неверная переменная окружения (сообщение валидации env) или недоступен PostgreSQL/Redis |
| `migrate` завершился с ошибкой | `docker/prod.sh logs migrate`; backend не стартует, пока миграции не прошли |
| Бот не отвечает | `docker/prod.sh logs bot`; проверьте `getWebhookInfo`, `BOT_WEBHOOK_SECRET`, что `API_DOMAIN` открывается снаружи |
| Письма не приходят | неверный пароль приложения Gmail или заблокирован исходящий порт 465 у хостинга: `docker/prod.sh logs backend \| grep -i smtp` |
| В журнале аудита у всех один IP, лимиты срабатывают у всех сразу | не задан `TRUST_PROXY_HOPS=1` (backend за Caddy должен брать IP из `X-Forwarded-For`) |

Остановка и полное удаление: `docker/prod.sh down` останавливает стек, данные сохраняются в томах. `docker/prod.sh down -v` удаляет тома, то есть **все данные**; без свежего бэкапа так делать нельзя.

## Тестовый стенд (Contabo)

| Что | Адрес |
| --- | --- |
| Админка | https://pm-admin.169-58-158-98.sslip.io |
| Mini App | https://pm-app.169-58-158-98.sslip.io |
| API и документация | https://pm-api.169-58-158-98.sslip.io/api/docs |
| Sentry | организация `slovait`: проекты `korzinka-pm-backend`, `korzinka-pm-bot`, `korzinka-pm-admin`, `korzinka-pm-miniapp`, окружение `staging` |

- Код лежит в `/opt/price-monitoring` (копия `git archive`, без `.git`): обновление — заново выгрузить архив коммита и `docker/prod.sh up -d --build`. С deploy key можно перейти на `git pull`.
- Порты 80/443 занимает Caddy проекта finance: наш стек работает в режиме behind-proxy (`BEHIND_PROXY_NETWORK=finance_default`), блок с тремя доменами добавлен в `/opt/finance/deploy/Caddyfile` (рядом резервная копия `Caddyfile.bak-*`).
- Пароль суперадмина сгенерирован и хранится только на сервере: `ssh contabo grep SEED_SUPERADMIN_PASSWORD /opt/price-monitoring/docker/.env.prod`.
- Бот: `@price_mo_bot`, режим webhook (`https://pm-api.169-58-158-98.sslip.io/telegram/webhook`), кнопка меню открывает Mini App. Это тот же бот, что в `backend/.env` для разработки: пока на него стоит webhook стенда, локальный бот в режиме polling получать обновления не сможет (Telegram отвечает 409). Для локальной работы заведите отдельного бота в @BotFather.

## 9. Доступы и секреты, которые нужно предоставить

«Генерируется» означает, что значение создаёт `docker/prod.sh init`, вводить ничего не нужно. Все значения вносятся только в `docker/.env.prod` на сервере.

| Что | Переменная | Где используется | Как получить |
| --- | --- | --- | --- |
| Три домена | `ADMIN_DOMAIN`, `APP_DOMAIN`, `API_DOMAIN` | Caddy (HTTPS), CORS, ссылки в письмах и xlsx, webhook бота | Решить, какие поддомены использовать; создать A-записи на IP сервера у регистратора |
| Почта для Let's Encrypt | `ACME_EMAIL` | Caddy: уведомления об истечении сертификата | Любой рабочий адрес владельца или IT |
| Доступ по SSH к серверу | — | Установка и обновление | Выдаёт хостинг (Contabo) или IT Korzinka; лучше вход по ключу |
| Доступ к репозиторию с сервера | — | `git clone`, `git pull` | GitHub: deploy key (только чтение) в Settings репозитория, либо personal access token |
| Токен Telegram-бота | `TELEGRAM_BOT_TOKEN` | backend (проверка initData Mini App), бот | [@BotFather](https://t.me/BotFather), команда `/newbot`; отдельные боты для теста и прода |
| Имя бота | `TELEGRAM_BOT_USERNAME` | ссылки-приглашения операторов | Выбирается при `/newbot`, без `@`, оканчивается на `bot` |
| Прямая ссылка на Mini App (необязательно) | `MINI_APP_DIRECT_LINK` | кнопки уведомлений бота | BotFather `/newapp`, ссылка вида `t.me/<бот>/<имя>` |
| SMTP: сервер и порт | `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | письма офису (приглашения, сброс пароля, выгрузки) | Gmail: `smtp.gmail.com`, `465`, `true`; для почты Korzinka — у IT |
| SMTP: логин | `SMTP_USER` | то же | Адрес ящика-отправителя |
| SMTP: пароль | `SMTP_PASSWORD` | то же | Gmail: пароль приложения Google (нужна двухэтапная аутентификация; обычный пароль не подходит) |
| Адрес отправителя | `SMTP_FROM` | поле «От» писем | Формат `Korzinka Price Monitoring <адрес>` |
| Email суперадмина | `SEED_SUPERADMIN_EMAIL` | логин первого администратора (сид) | Выбирает владелец |
| Пароль суперадмина | `SEED_SUPERADMIN_PASSWORD` | пароль первого администратора, от 12 символов | Придумывает владелец; сменить после первого входа и убрать из env |
| DSN Sentry (необязательно) | `BACKEND_SENTRY_DSN`, `BOT_SENTRY_DSN`, `ADMIN_SENTRY_DSN`, `APP_SENTRY_DSN`, `SENTRY_CSP_ORIGIN` | ошибки API и фоновых задач (выгрузки, волны, почта, outbox), бота, админки и Mini App | sentry.io или self-hosted GlitchTip: проекты Node.js (API), Python (бот) и два Browser JavaScript (админка, Mini App), Settings → Client Keys (DSN). `SENTRY_CSP_ORIGIN` — `https://<host>` из DSN фронтендов (для CSP) |
| Куда копировать бэкапы (рекомендуется) | — | копия вне сервера | Доступ по SSH/rsync к другой машине или S3-бакет с ключами; настраивается на стороне владельца |
| Пароль PostgreSQL | `POSTGRES_PASSWORD` | backend, бэкапы | Генерируется |
| Пароль Redis | `REDIS_PASSWORD` | backend, бот | Генерируется |
| Сервисный токен бот → backend | `INTERNAL_API_TOKEN` | заголовок `X-Internal-Token` | Генерируется |
| Секрет ссылок на фото | `FILE_URL_SECRET` | подпись временных ссылок | Генерируется |
| Секрет webhook | `BOT_WEBHOOK_SECRET` | проверка запросов Telegram к webhook | Генерируется |
