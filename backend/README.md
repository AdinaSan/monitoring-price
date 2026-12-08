# Backend — мониторинг цен Korzinka

NestJS-сервер: бизнес-логика, REST API для админки (`/api/v1/admin`) и Mini App (`/api/v1/app`), фоновые задачи, SSE.

Стек: NestJS 12, TypeScript 6.0 (strict), zod 4, Drizzle ORM + PostgreSQL 19, Redis 8 (ioredis),
pino, @nestjs/terminus, @nestjs/swagger + Scalar. Пакетный менеджер — **bun**, рантайм — Node.js 26.

## Быстрый старт

```bash
bun install                # из корня монорепо или из backend/
cp .env.example .env       # заполнить секреты (TELEGRAM_BOT_TOKEN, INTERNAL_API_TOKEN)
bun run start:dev          # http://localhost:3000
```

Локальные PostgreSQL, Redis и Mailpit поднимаются docker-compose из корня репозитория.
Без них сервер стартует: `/api/v1/health/ready` ответит 503, пока зависимости недоступны.

## Переменные окружения

Полный список с комментариями — `.env.example`, схема — `src/config/env.schema.ts`.
Неверный env → процесс завершается с кодом 1 и списком всех ошибок (значения секретов не выводятся).

| Переменная | По умолчанию (dev) | Назначение |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development` / `test` / `production` |
| `HOST`, `PORT` | `0.0.0.0`, `3000` | адрес HTTP-сервера |
| `APP_TZ` | `Asia/Tashkent` | часовой пояс бизнес-логики |
| `LOG_LEVEL` | `info` | уровень pino |
| `API_DOCS_ENABLED` | `true` | публиковать `/api/docs` |
| `CORS_ORIGINS` | пусто | origin фронтендов через запятую; по нему же CSRF-проверка `Origin` изменяющих запросов админки |
| `DATABASE_URL`, `DATABASE_POOL_MAX`, `DATABASE_*_TIMEOUT_MS` | локальный PostgreSQL | подключение к БД |
| `REDIS_URL` | `redis://localhost:6379` | Redis |
| `SMTP_HOST/PORT/SECURE/USER/PASSWORD/FROM` | Mailpit `localhost:1025` | почта; в prod — Gmail `smtp.gmail.com:465`, пароль приложения |
| `EMAIL_MAX_ATTEMPTS`, `EMAIL_RETRY_BASE_MS` | `6`, `60000` | письма офису: попыток отправки и задержка первого повтора (дальше вдвое больше) |
| `ADMIN_APP_URL` | `http://localhost:5173` | адрес админки для ссылок в письмах; в prod обязателен |
| `TELEGRAM_BOT_TOKEN` | — | токен бота (проверка initData) |
| `TELEGRAM_BOT_USERNAME` | — | имя бота без `@` для ссылок-приглашений `https://t.me/<имя>?start=<токен>` |
| `INTERNAL_API_TOKEN` | — | сервисный токен бота, ≥ 32 символов |
| `HEALTH_CHECK_TIMEOUT_MS`, `HEALTH_DISK_PATH`, `HEALTH_DISK_THRESHOLD_PERCENT` | `3000`, `/`, `0.9` | health-проверки |
| `SEED_SUPERADMIN_EMAIL`, `SEED_SUPERADMIN_PASSWORD` | — | первый суперадмин для `db:seed` (обе или ни одной, пароль ≥ 12 символов) |

В `production` переменные БД, Redis, CORS, SMTP и токены обязательны — значения по умолчанию не подставляются.

## Скрипты

| Команда | Что делает |
| --- | --- |
| `bun run start:dev` | сервер с перезапуском при изменениях |
| `bun run build` / `bun run start:prod` | сборка в `dist/` и запуск |
| `bun run lint` / `lint:fix` | ESLint 10 + typescript-eslint (strict type-checked) + Prettier |
| `bun run typecheck` | `tsc --noEmit` по src, test и конфигам |
| `bun run test` / `test:cov` | unit-тесты (Jest 30, `src/**/*.spec.ts`) |
| `bun run test:e2e` | e2e без внешней инфраструктуры: Redis подменяется, БД — PGlite в памяти (`test/utils/create-db-test-app.ts`) |
| `bun run openapi:export` | пишет `openapi.json` без запуска сервера и без БД — для генерации клиентов фронтендов |
| `bun run db:generate` | миграция из изменений схемы (`src/database/schema` → `drizzle/`) |
| `bun run db:migrate` | применить миграции (drizzle-kit) |
| `bun run db:migrate:prod` | применить миграции из собранного `dist/` (без dev-зависимостей) |
| `bun run db:studio` | Drizzle Studio |
| `bun run db:seed` | сидеры из `src/database/seeds`: регионы, типы промо, параметры, суперадмин; вне production — ещё демо-данные из Excel (см. «Демо-данные») |

## База данных

PostgreSQL 19, Drizzle ORM. Схема — `src/database/schema/` (файл на агрегат, всё реэкспортируется
из `index.ts`), SQL-миграции — `drizzle/` (генерирует drizzle-kit, проверяем глазами перед коммитом).

```bash
bun run infra:up                       # из корня: PostgreSQL, Redis, Mailpit в Docker
bun run db:migrate                     # применить миграции
bun run db:seed                        # справочники и суперадмин (идемпотентно, можно повторять)
bun run db:generate --name <что_изменилось>   # после правки схемы — новая миграция
```

Без Docker схема проверяется тестами: `src/database/schema/*.spec.ts` применяют все миграции
к PostgreSQL в памяти (PGlite, та же major-версия) и проверяют, что таблицы и колонки совпадают
со схемой Drizzle, а ключевые ограничения работают; `src/database/seeds/seeders.spec.ts` прогоняет
сидеры дважды.

**Демо-данные из Excel (dev-сид)**

`bun run db:seed` кроме справочников загружает реальные данные из `test/fixtures/excel/`
(KVI от 04.11.2026, апрельский архив KVI, First Price от 12.11.2026) — для разработки админки,
Mini App и расчёта PI. Переключатель — `NODE_ENV`: при `production` dev-сидеры не добавляются
в запуск, а если их вызвать напрямую — отказываются работать и пишут в лог `refused`.
Сид идемпотентен (можно запускать повторно); код — `src/database/seeds/dev/`, тест — `dev-seeders.spec.ts`.

| Что                  | Сколько                   | Откуда и как                                                                                                                                              |
| -------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Категории            | 99                        | SAP-префикс (9 цифр) кода SKU; названий в Excel нет — заглушка «Категория SAP …», группа dry/non_food/fresh у 40 категорий (где её знает апрельский лист) |
| SKU                  | 446                       | ключ — SAP-код; название, КМ, фасовка из названия («1,5л», «200гр», «30шт», «вес» = 1 кг; у 26 SKU фасовки в названии нет)                                |
| Сети и базары        | 11                        | ключ — название; «Макро»/«Makro», «Ассорти»/«Assorti» сведены в одну сеть; 3 базара (Фархадский, Универсам, Чорсу)                                        |
| Маркеты конкурентов  | 11                        | по одному на сеть в г. Ташкент («Makro — Ташкент»), базар — сам маркет; адресов в Excel нет                                                               |
| Наши магазины        | 3                         | K097, K083, K102; пары с базарами — `stores.our_store_id`                                                                                                 |
| Корзины              | 2                         | `KVI`, `FIRST_PRICE`; расписание — неделя, понедельник, срок сбора из параметров системы                                                                  |
| Версии               | 3                         | KVI v1 (апрель, `superseded`), KVI v2 (04.11.2026, `active`), First Price v1 (12.11.2026, `active`)                                                       |
| Состав и цены        | 464 строки                | наша цена, цена без РМ, срок РМ; закуп и объём продаж — в `basket_item_commercials`                                                                       |
| Цены наших магазинов | 330                       | First Price: 110 SKU × K097/K083/K102                                                                                                                     |
| Конкуренты корзин    | 7 (KVI), 10 (First Price) | и привязка корзин к маркетам этих сетей                                                                                                                   |

Период объёма продаж берётся из заголовка колонки как есть (год — год начала версии) и может быть
устаревшим (Q-26). Версии, уже созданные в БД, повторный запуск не перезаписывает.
Не загружаются: цены конкурентов (`competitor_prices.json`), эталоны PI — они нужны тестам расчёта, а не данным.

**Соглашения схемы**

- Ключи — UUID v7 (`uuidv7()`); у изменяемых сущностей `created_at`, `updated_at`, `updated_by`;
  мягкое удаление `archived_at` — у справочников и сущностей с историей; журналы только дописываются.
- Цены на ценниках — целые сум (`integer`): до 2,1 млрд сум за упаковку, вдвое компактнее `bigint`
  в самой большой таблице `task_rows`. Расчётные цены (аналог, средняя базара) — `numeric(14,2)`,
  закуп — `numeric(14,4)` (как в SAP), объёмы — `numeric(14,3)` (шт или кг), обороты — `numeric(20,3)`.
- Enum — Postgres `pgEnum` из TS-enum `src/common/enums`; статусы строки и маркета совпадают
  с `@pm/i18n` (тест `statuses-parity.spec.ts`). Новое значение — `ALTER TYPE … ADD VALUE`.
- Секреты: пароли — только argon2id, токены сессий, приглашений и ссылок — только хеши,
  телефоны — E.164 (CHECK). Объём продаж и закуп — в отдельной таблице `basket_item_commercials`:
  запросы API оператора её не подключают (BE-1.07).
- Параметры (таймаут блокировки, пороги, сроки) — в `system_parameters`, не в коде;
  значения по умолчанию со ссылками на ТЗ — `src/database/seeds/data/system-parameters.data.ts`.

**Таблицы**

| Область    | Таблица                                         | Что хранит                                                                                       |
| ---------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Доступ     | `users`                                         | все роли: оператор (телефон, Telegram), офис (логин, хеш пароля), статус, язык, блокировка входа |
|            | `user_regions`                                  | регионы пользователя (зона видимости менеджера)                                                  |
|            | `sessions`                                      | сессии админки и Mini App: хеш токена, срок, «Запомнить меня», отзыв                             |
|            | `login_attempts`                                | журнал попыток входа в админку                                                                   |
|            | `invitations`                                   | приглашения операторов: телефон, хеш токена, срок, статус                                        |
|            | `access_events`                                 | журнал доступа операторов: приглашение, активация, номер не совпал, отвязка                      |
|            | `audit_log`                                     | аудит изменений: кто, сущность, действие, diff                                                   |
| География  | `regions`, `cities`                             | регионы (ISO 3166-2:UZ) и города                                                                 |
| Маркеты    | `chains`                                        | сети конкурентов и базары                                                                        |
|            | `stores`                                        | маркеты конкурентов; пара с нашим магазином (`our_store_id`)                                     |
|            | `our_stores`                                    | наши магазины (K097…) для First Price                                                            |
|            | `store_assignments`                             | постоянное закрепление «оператор → маркет»                                                       |
| Справочник | `categories`                                    | категории: код SAP, группа dry / non_food / fresh                                                |
|            | `skus`                                          | SKU: код SAP или M-код, фасовка, «Что искать», EAN, источник                                     |
|            | `promo_types`                                   | типы промо: названия на 3 языках, правило индекса, поля ввода                                    |
| Корзины    | `baskets`, `basket_schedules`                   | корзины и их расписание (частота, день старта, срок сбора)                                       |
|            | `basket_competitors`, `basket_stores`           | конкуренты корзины и маркеты, где её собирают                                                    |
|            | `basket_versions`, `basket_items`               | версии корзины и состав с ценами Korzinka                                                        |
|            | `basket_item_commercials`                       | **секретно:** объём продаж (вес в PI) и закупочная цена                                          |
|            | `our_store_prices`                              | цены Korzinka по нашим магазинам                                                                 |
| Загрузки   | `import_sessions`, `import_session_rows`        | проверенный xlsx: сводка, сравнение, отчёт по строкам с ошибками; применение, отмена, срок 24 ч  |
| Волны      | `waves`, `wave_competitors`                     | волна (ISO-неделя, срок сбора) и зафиксированные конкуренты                                      |
| Сбор       | `tasks`                                         | маркет × корзина в волне: статус маркета, назначение, проверка, утверждение                      |
|            | `task_locks`                                    | блокировки маркета и история визитов (одна активная на задание и на оператора)                   |
|            | `task_rows`                                     | строки: наличие, цены, промо, аналог, базар, предупреждения, `version`                           |
|            | `row_events`                                    | история строки: кто, когда, было → стало                                                         |
|            | `photos`, `row_photos`                          | фото и их связь со строками (многие ко многим)                                                   |
|            | `idempotency_keys`                              | ключи `Idempotency-Key` для офлайн-повторов                                                      |
| Итоги      | `pi_snapshots`                                  | снимки PI по разрезам волны                                                                      |
|            | `history_waves`, `history_wave_rows`            | прошлые волны из Excel (upd.xlsx) для трендов PI: корзина × регион × неделя, цены «SKU × сеть»   |
|            | `export_jobs`                                   | выгрузки xlsx: параметры, статус, файл                                                           |
|            | `export_photo_links`, `export_photo_link_opens` | временные ссылки на фото и журнал открытий                                                       |
| Настройки  | `notification_templates`                        | тексты и включение уведомлений (Telegram, почта)                                                 |
| Настройки  | `bot_status`                                    | одна строка: когда бот последний раз выходил на связь (heartbeat), для «онлайн» в админке       |
| Настройки  | `metrics`                                       | метрики и формулы (Q-48): правки стандартных метрик и свои метрики, версия формулы               |
|            | `user_notification_subscriptions`               | подписки сотрудника на письма                                                                    |
|            | `system_parameters`                             | параметры системы: ключ → типизированное значение                                                |

## Корзины и волны

Корзина (`KVI`, `SKVI`, `FIRST_PRICE`) — состав SKU в версиях, расписание, конкуренты (сети)
и маркеты, где её собирают. Волна — один цикл сбора по корзине: маркет × корзина = задание,
SKU версии = строки задания. Модули `baskets`, `basket-versions`, `waves`, `assignments`, `queue`.

**Версии.** У корзины одна активная версия (уникальный индекс): из неё следующая волна берёт
состав и веса SKU (объём продаж). Новая версия появляется загрузкой xlsx (см. «Импорт xlsx»):
прежняя активная → `superseded`, новая → `active`. Волна при создании запоминает свою версию
и конкурентов (`wave_competitors`), поэтому **изменения корзины действуют со следующей волны**
(ТЗ §7, правило 5): текущая волна дособирается по старой версии, конкурентам и срокам.

**Расписание** (`PUT /admin/baskets/{id}/schedule`, правила — `src/modules/waves/schedule/`,
Q-39 ждёт подтверждения):

| Правило | Как работает |
| --- | --- |
| Время | всё в `APP_TZ` (Asia/Tashkent); волна стартует в 00:00 дня старта |
| `week` | каждую неделю в день старта (1 — пн … 7 — вс) |
| `two_weeks` | через 14 дней от последней волны корзины (непрерывный счёт недель, не чётность ISO-номера); волн не было — ближайший день старта; ручная волна — новая точка отсчёта |
| `month` | первый день старта в календарном месяце (пн → первый понедельник) |
| Номер | ISO-неделя даты старта (Q-07): одна волна корзины на неделю |
| Срок сбора | `collection_days` суток до 00:00 (пн со сроком 3 → чт 00:00); не задан — параметры `collection_days_week` / `_two_weeks` / `_month` = 3/5/7 (Q-08) |
| Пропуск | старт, пропущенный из-за простоя сервера, догоняется, пока окно сбора открыто |
| Блокеры | нет активной версии (`BASKET_NO_ACTIVE_VERSION`), корзина в архиве, нет конкурентов или маркетов (`BASKET_NOTHING_TO_COLLECT`), расписание выключено |

**Планировщик.** Тик (BullMQ, каждые `SCHEDULER_TICK_EVERY_MS`, по умолчанию 5 мин; вручную —
`POST /admin/queues/scheduler/run`, без Redis работает так же) создаёт волны, которым пора,
и закрывает волны с наступившим сроком. Повторный тик ничего не дублирует. Суперадмин может
создать волну сейчас (`POST /admin/baskets/{id}/waves/generate`, идемпотентно в пределах недели),
менеджер — закрыть досрочно (`POST /admin/waves/{id}/close`). При закрытии «Не начат» → «Не собрано»,
«В работе» → «Собрано» (блокировка снимается), остальные статусы не меняются; проверка и
утверждение после срока продолжаются. Задания получают постоянных операторов маркетов (Q-06).

## Импорт xlsx

Справочник SKU (BE-2.04) и версии корзин (BE-2.05) загружаются из xlsx в два шага:
проверка → применение. Общая часть — `src/modules/imports`, чтение и запись xlsx —
порты `XlsxReader` / `XlsxWriter` (`src/common/xlsx`, реализация на read-excel-file и
write-excel-file).

1. `POST …/imports` (multipart, поле `file`) — файл проверяется целиком и построчно, **ничего не
   записывается**; создаётся сессия `draft` со сводкой, сопоставлением колонок, сравнением и отчётом.
2. `GET …/imports/{id}?filter=errors&page=…` — отчёт: у каждой строки `action`
   (`create` / `update` / `unchanged` / `invalid`) и замечания `code + params` с колонкой и ячейкой
   (`B88`). Тексты RU/UZ/EN — `src/modules/imports/issues/import-issue-messages.ts` и Swagger `ImportIssue`.
3. `POST …/imports/{id}/apply` — одной транзакцией и **только без ошибок** (иначе 409
   `IMPORT_HAS_ERRORS`); повтор возвращает ту же сессию. Данные изменились после проверки — 409 `IMPORT_OUTDATED`.
4. `DELETE …/imports/{id}` — отмена. Непримененная сессия живёт 24 ч (410 `IMPORT_EXPIRED`).

| Что | Эндпоинты (`/api/v1/admin`) | Право |
| --- | --- | --- |
| Справочник SKU | `GET skus/import/template`, `POST skus/imports`, `GET/DELETE skus/imports/{id}`, `POST skus/imports/{id}/apply` | `settings.manage` |
| Версия корзины | `POST baskets/{id}/versions/imports` (+ `valid_from`, `sales_period_from/to`), `GET/DELETE …/imports/{importId}`, `POST …/apply` | `settings.manage` |
| История версий | `GET baskets/{id}/versions`, `GET baskets/{id}/versions/{versionId}`, `GET baskets/{id}/versions/{a}/compare/{b}` | `dashboard.view` (+ `purchase_price.view` для объёма и закупа) |

- **Шаблон справочника** — генерируется: лист «SKU», «Пример», «Справочник категорий», «Инструкция».
  Колонки узнаются по заголовку (регистр и «ё» не важны) или по ключу (`code`, `name`…).
- **Корзина** — по шаблону `docs/upd.xlsx` (Q-03): «Сап код», «Розн цена Korzinka» (РЦ), «Цена без
  промо Korzinka» (цена без РМ), «Период действия промо (вкл-но)», «Объём продаж …», «Закупочная цена»;
  остальные колонки (КМ, обороты, конкуренты) игнорируются. SKU должен быть в справочнике
  (`sku_not_found` — сначала загрузите справочник). `#N/A` — пусто, `9999-12-31` — акции нет,
  закуп 0 — пусто с предупреждением (Q-35). Период продаж — из формы, иначе из заголовка
  «Объём продаж 12.09 - 22.09» с предупреждением (Q-26). Цены наших магазинов (First Price)
  переходят в новую версию для тех же SKU.
- **Безопасность:** только `.xlsx` (`.xls`, `.xlsb`, `.xlsm` — 422 `IMPORT_FILE_INVALID` с
  `details.format`), до 10 МБ (413), до 20 000 строк; архив распаковывается потоково с пределом
  150 МБ и 2 000 частей (zip-бомба); при записи xlsx строки на `= + - @` экранируются апострофом.
  Пределы — `src/common/xlsx/xlsx.constants.ts`, срок сессии — `src/modules/imports/imports.constants.ts`.

## Документация API

- Scalar UI: `http://localhost:3000/api/docs`
- OpenAPI JSON: `http://localhost:3000/api/docs/openapi.json` (и файл `openapi.json` после `openapi:export`)
- Как описывать эндпоинты и DTO: [`docs/api-conventions.md`](docs/api-conventions.md)

Все маршруты — `/api/v1/...`. Health: `GET /api/v1/health` (liveness), `GET /api/v1/health/ready` (БД, Redis, диск).

Три входа и их защита:

| Префикс | Кто | Авторизация |
| --- | --- | --- |
| `/api/v1/admin/**` | админка | cookie-сессия, CSRF по Origin, права по матрице, регионы |
| `/api/v1/app/**` | Mini App оператора | `POST /app/auth/telegram` проверяет подпись initData токеном бота → Bearer-токен (в БД — SHA-256); проверка на каждом запросе, отвязка гасит сессии сразу (403 `OPERATOR_REVOKED`) |
| `/api/v1/internal/bot/**` | Telegram-бот | `X-Internal-Token` = `INTERNAL_API_TOKEN` (сравнение за постоянное время), без cookie и CSRF; контракт — `bot/docs/internal-api.md` |

Жизненный цикл оператора: `invited` (создан офисом, выдана ссылка) → `active` (вошёл через бота, номер совпал) →
`disabled` (отвязан: сессии и ссылка погашены, маркет освобождён, данные сохранены) → `invited` (восстановлен новой ссылкой).
Ссылка-приглашение: `active` → `used` / `revoked` (перевыпуск, отзыв, отвязка, «номер не совпал» — параметр
`invitation_revoke_on_phone_mismatch`) / `expired` (`invitation_ttl_hours`). Открытая ссылка видна офису только в ответе
создания, перевыпуска и восстановления.

## Структура

```
src/
  main.ts                 запуск: проверка env → Nest → логгер → /api, /v1, CORS → Swagger
  app.module.ts           корневой модуль, глобальные фильтр ошибок и пайп валидации
  bootstrap/              общая настройка приложения (сервер, e2e, openapi:export)
  config/                 zod-схема env, AppConfigService (типизированный доступ)
  common/
    constants/            префиксы, заголовки, пагинация, языки, схемы авторизации
    enums/                доменные enum (роли, статусы, промо…) — источник для pgEnum и DTO
    security/             хеширование паролей (argon2id)
    errors/               каталог кодов ошибок + тексты RU/UZ/EN, DomainException
    filters/              глобальный фильтр → { code, message_ru, message_uz, message_en, details }
    pipes/                валидация zod (Standard Schema) → 422 VALIDATION_FAILED
    dto/                  ErrorResponse, пагинация
    decorators/           @ApiStandardErrors, @ApiAdminAuth/@ApiMiniAppAuth/@ApiServiceAuth, @ApiIdempotencyKey
    swagger/              сборка OpenAPI, теги, схемы авторизации, Scalar
    logging/              nestjs-pino: request-id, редактирование секретов и ПДн
    http/                 аудитория маршрута (admin/app), cookie, IP/User-Agent/X-Request-Id, ActorContext
    security/             argon2id, коммерческие поля (закупка, оборот) и их проверка в OpenAPI
    time/                 Clock — единственный источник времени (в тестах FakeClock)
    xlsx/                 порты XlsxReader/XlsxWriter, защита от zip-бомбы и формула-инъекции
  database/               Drizzle + pg: модуль, схема (schema/), сидеры (seeds/), скрипты миграций и сида,
                          testing/ — PGlite для тестов схемы (не попадает в сборку)
  redis/                  общий клиент ioredis
  modules/<feature>/      фичи: controller, service, repository, dto, *.spec.ts
    health/               liveness / readiness
    parameters/           типизированное чтение system_parameters с кэшем
    access/               RBAC: матрица прав, principal, RegionScope, PermissionsGuard, вырезание закупки (BE-1.06, BE-1.07)
    sessions/             сессии админки, cookie, AdminSessionGuard, CSRF OriginGuard, «Мои сеансы» (BE-1.03, BE-1.05)
    auth/                 вход/выход, блокировка после неудачных попыток, GET /admin/me (BE-1.03, BE-1.04)
    users/                сотрудники офиса: CRUD, роль и регионы, отключение, сброс пароля (BE-1.08)
    audit/                журнал аудита и GET /admin/audit (BE-1.09)
    regions/              регионы в зоне видимости пользователя
    app-auth/             вход в Mini App по Telegram initData, Bearer-сессии, AppSessionGuard, /app/me (BE-1.10)
    invitations/          ссылки-приглашения операторов: токен (только хеш), срок, погашение (BE-1.11)
    access-journal/       журнал доступа операторов access_events (BE-1.13)
    operators/            операторы в админке: создание с приглашением, перевыпуск, отвязка, восстановление (BE-1.11…1.14)
    bot-internal/         внутренний API бота /internal/bot: ссылка, активация, статус, язык (BE-1.12)
    imports/              общая часть загрузок xlsx: сессия, отчёт по строкам, разбор ячеек и колонок, приём файла
    sku-import/           загрузка справочника SKU из xlsx и шаблон (BE-2.04)
    basket-versions/      версии корзины: загрузка xlsx, история, состав, сравнение (BE-2.05)
test/                     e2e-тесты
drizzle/                  SQL-миграции drizzle-kit
```

## Соглашения

- Ошибки — только `DomainException(ErrorCode.X, details)`; тексты — в `src/common/errors/messages/`.
- Вход валидируется zod-схемой в декораторе параметра: `@Body({ schema })`.
- Логи: JSON (pino), в dev — pino-pretty. Каждый ответ содержит `X-Request-Id`
  (берётся из запроса или генерируется). Заголовки `Authorization`, `Cookie`, `X-Internal-Token`,
  `Set-Cookie` и поля `password`, `initData`, `phone`, `token` в логах заменяются на `[REDACTED]`.
- Файлы до ~250 строк, без `any` и `as`, без магических строк и чисел (правила — `CLAUDE.md` в корне).
