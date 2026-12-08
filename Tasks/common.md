# Общее: инфраструктура, дизайн-система, i18n

## S0 · Подготовка

| ID | Задача | Статус |
| --- | --- | --- |
| CMN-0.01 | Перевести бэкенд с yarn на bun: `bun.lock`, `packageManager`, `trustedDependencies`, README; сборка и тесты проходят | ✅ |
| CMN-0.02 | Правила архитектуры и кода для всех проектов — `CLAUDE.md` в корне | ✅ |
| CMN-0.03 | Git-репозиторий для монорепо (`admin/`, `web-app/`, `backend/`, `bot/`, `shared/`, `docs/`, `Tasks/`), `.gitignore`, `.editorconfig`, корневой README; убрать вложенный `backend/.git` (Q-15); bun workspaces в корне | ✅ |
| CMN-0.04 | Секреты вне репозитория: `backend/.env` (там BOT_TOKEN) остаётся в `.gitignore`, `.env.example` во всех проектах | ✅ |
| CMN-0.05 | Единые версии: Node 26 LTS (`.nvmrc`, `engines`), bun 1.4 (`packageManager`) во всех JS-проектах, Python 3.14 (`.python-version`) | ✅ |
| CMN-0.06 | `docker-compose.dev.yml`: PostgreSQL 19, Redis 8; тома, healthcheck; скрипт сброса БД | ✅ |
| CMN-0.07 | Общий пакет `shared/design-system`: tokens.css/json, шрифты Korzinka, логотип; preset темы Tailwind 4 из токенов (цвета, тональные палитры, статусы, радиусы, отступы, типографика) | ✅ |
| CMN-0.08 | Общий набор shadcn/ui-компонентов, стилизованных под макеты, и адаптивные обёртки: `ResponsiveDialog`, `ResponsiveMenu`, `ResponsiveSelect`, `ResponsiveDatePicker`, `ConfirmSheet` (Dialog/Popover на десктопе, bottom sheet vaul на мобильных) | ✅ |
| CMN-0.09 | Иконки: линейные 20×20, штрих 1.75, скруглённые концы — lucide-react (Q-14) | ✅ |
| CMN-0.10 | Общий словарь i18n RU/UZ/EN (ключи из README дизайн-системы) и форматтеры: цена `12 900 сум / söm / UZS`, дата, «38 из 100», неразрывный пробел, узбекский по новому алфавиту (Ö Ğ Ş Ç, тутуқ `ʼ`; 12.2026) | ✅ |
| CMN-0.11 | Генерация типизированного API-клиента из OpenAPI бэкенда для админки и Mini App (`bun run api:generate`) | ✅ |
| CMN-0.12 | Единые конфиги: `@pm/eslint-config` (base, react, node, nest), Prettier в корне (`.prettierrc.json`, Markdown не форматируется), max-lines 250 warn / 400 error, pre-commit на lefthook (ESLint, Prettier, ruff по staged-файлам) | ✅ |
| CMN-0.13 | CI: lint, typecheck, тесты и сборка всех 4 проектов на каждый push (платформа — Q-16) | ✅ |
| CMN-0.14 | Тестовые данные: эталонные JSON из `docs/*.xlsb` (`backend/test/fixtures/excel/`, скрипт `tools/excel-fixtures/`); dev-сид в БД (`backend/src/database/seeds/dev/`, только вне production): 446 SKU, 2 корзины (KVI — 2 версии, First Price), 11 сетей и базаров, 3 наших магазина | ✅ |
| CMN-0.16 | Статусы строки SKU строго по ТЗ (Не отмечено, Актуально, Внесено, Внимание, На доработке, Проверено офисом) в `@pm/i18n` и в Mini App — сейчас каркас показывает «Не проверено/Проверено» из словаря дизайн-системы; перенести строки Mini App из `web-app/src/shared/i18n/messages` и админки из `admin/src/shared/i18n/locales` в `@pm/i18n`, где они общие | ✅ |
| CMN-0.17 | Типизированный линт (typescript-eslint `strictTypeChecked`) для admin, web-app и `shared/*` — сейчас он только у бэкенда; исправить найденное | ✅ |
| CMN-0.15 | Почта: переменные SMTP заложены в `backend/.env.example`, в dev — Mailpit. Аккаунт Gmail с паролем приложения получен, вход в SMTP проверен на тестовом стенде (CMN-6.14) | ✅ |

## S1 · Доработки общих пакетов

| ID | Задача | Статус |
| --- | --- | --- |
| CMN-1.01 | По итогам волны 2 S1: иконки `mail` и `phone` в `appIcons`; экспорт `isMenuAction` из `@pm/ui`; утилиты safe area (`pt-safe`, `pb-safe`, `bottom-safe`) учитывают `--tg-viewport-*` — убрать локальные `pt-app-inset`/`pb-app-inset` в Mini App; `mapTelegramLanguage` и ключ сохранения языка — в `@pm/i18n`; плейсхолдер поиска на узбекском короче («Qidiruv yoki skaner») | ✅ |
| CMN-1.02 | Линтер ловит неизвестные классы Tailwind (например, `eslint-plugin-better-tailwindcss` в `@pm/eslint-config`): в WA-1.02 остался удалённый `pb-app-inset`, Tailwind молча его пропустил; `@pm/api-client`: `onUnauthorized` с промисом для повторного входа и повтора запроса; перевести HTTP-слой Mini App (`web-app/src/shared/api/app/http.ts`) на сгенерированный клиент | ✅ |

## S6 · Стабилизация, деплой, пилот

| ID | Задача | Статус |
| --- | --- | --- |
| CMN-6.01 | Dockerfile для backend, admin (статика), web-app (статика), bot; `docker-compose.prod.yml` | ✅ |
| CMN-6.02 | Окружения dev / stage / prod, reverse proxy с HTTPS, домены для админки, Mini App и API | ✅ |
| CMN-6.03 | Ежедневные бэкапы PostgreSQL с хранением 30 дней, бэкап каталога файлов, проверка восстановления | ✅ |
| CMN-6.04 | Мониторинг ошибок (Sentry или self-hosted аналог) во всех проектах; алерты при сбое бота и импорта; сделано: бэкенд, бот, админка и Mini App (DSN фронтендов — через /client-config.json, CSP из env) | ✅ |
| CMN-6.05 | Нагрузочный тест: 50 операторов одновременно, корзина 300 SKU; проверка целей по скорости из ТЗ — на PostgreSQL 18 с годом истории все цели выполнены (`docs/testing/load-test.md`); «Принять выбранные» переписано пакетом: 2,8 с → 0,26 с | ✅ |
| CMN-6.06 | Приёмочный прогон всех негативных сценариев раздела 11 ТЗ (чек-лист + автотесты) | ✅ |
| CMN-6.07 | Проверка адаптивности: 360/390/768/1024/1280/1440 px, bottom sheet на всех оверлеях мобильной версии; ручная проверка админки в Safari и Edge (из AD-6.03: автоматически — axe WCAG 2.2 AA в Chromium). Сделано автоматически: `admin/e2e/responsive.e2e.ts` (15 разделов × 6 ширин без горизонтальной прокрутки, диалог — шторка на 360 и окно на 1440, самопроверка), `web-app/e2e/responsive.e2e.ts` (5 экранов × 360/390/768/1024); осталось — ручной прогон в Safari и Edge при тестировании с командой | 🔄 |
| CMN-6.08 | Инструкции: оператору (1 страница с картинками), менеджеру, утверждающему, суперадмину; на RU и UZ — документ https://claude.ai/artifact/XMYmxTzAka22ev9iPhtAi3: вкладки «Инструкции» (RU, по ролям, сквозной сценарий), «Памятка оператору» (RU и UZ со скриншотами Mini App), «Körsatmalar (oʻzbekça)» (офисные роли); узбекский текст — на вычитку носителем (CMN-6.13) | ✅ |
| CMN-6.09 | Скрипт сверки пилота: цены и PI из системы против Excel-файлов волны, отчёт о расхождениях — `tools/pilot-reconcile` (uv, отчёт xlsx, код выхода 1 при расхождениях; на эталоне пересчёт PI совпал с файлом) | ✅ |
| CMN-6.10 | Обучение пилотной группы и заведение доступов (3–5 операторов, 1–2 менеджера) | ⬜ |
| CMN-6.11 | Хранение персональных данных и фото на серверах в Узбекистане — снято (решение 08.12.2026): хранить только в Узбекистане не обязательно; IT Korzinka позже развернёт систему на своих внутренних серверах (`docs/deploy.md`) | ✅ |
| CMN-6.13 | Не нужна (решение 08.12.2026: заказчик прочитала узбекские тексты сама). Было: вычитка узбекских текстов носителем: интерфейс, ошибки API, бот, письма; в первую очередь статусы строки и маркета (`row_status.*`, `market_status.*` в `@pm/i18n`), спорное — «Ofis tekshirdi» (Проверено офисом); тексты бота не из макетов: `invite.foreign_contact`, `invite.welcome_no_wave`, `start.active`; экраны входа Mini App (`app.auth.*` в `web-app/src/shared/i18n/messages/uz.ts`); админка: группы `staff`, `sessions`, `password_policy`, `permission_*` в `admin/src/shared/i18n/locales/uz.json`; админка: группы `operators.*`, `operator_access.*`, `operator_events.*`, `list.*`; админка, настройки (~330 ключей): `settings_common`, `catalog`, `locations`, `params`, `promo_types`; статус «Yigʻilmadi» (Не собрано); бот: `notify.task_*`, `notify.more_stores_*`, `format.datetime`, `format.months`; админка: `baskets.*`, `xlsx_import.*`, `import_issues.*`; админка: `operator_markets.*`, `header.live_reconnecting`; Mini App: `app.pack_units.*` (dona); тексты уведомлений бота по умолчанию — `backend/src/modules/notification-templates/defaults/telegram-defaults.ts` (UZ с подстановками: «{{accepted}}ingizni», «{{time_left}}dan keyin») | ✅ |
| CMN-6.12 | Руководство по эксплуатации для IT Korzinka: деплой, обновление, бэкапы, ротация секретов — `docs/operations.md` (состав системы, ежедневная проверка, мониторинг, обновление и откат, смена каждого секрета, обслуживание, частые сбои, зоны ответственности; установка и бэкапы — `docs/deploy.md`) | ✅ |
| CMN-6.14 | Тестовый стенд на Contabo: домены sslip.io (`pm-admin`/`pm-app`/`pm-api`), стек за Caddy проекта finance (режим behind-proxy), Sentry (4 проекта в Slovait, тестовые ошибки всех четырёх дошли), суперадмин, бот `@price_mo_bot` в режиме webhook | ✅ |
