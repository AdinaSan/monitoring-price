# admin — админка офиса

React 19 + Vite 8 + TypeScript (strict) + Tailwind CSS 4. UI — `@pm/ui` (shadcn/ui на токенах `@pm/design-system`),
строки — `@pm/i18n` + локальный словарь, данные — TanStack Query, роутинг — React Router 8.

## Запуск

```bash
bun install                 # из корня монорепо
cp .env.example .env        # из admin/
bun run dev                 # http://localhost:5173
bun run build               # tsc -b + vite build
bun run lint                # eslint (max-lines, без any и as)
bun run test                # vitest + Testing Library (jsdom)
bun run test:e2e:install    # один раз: браузер Chromium для Playwright
bun run test:e2e            # E2E на моке: десктоп 1440 и телефон 375 (e2e/*.e2e.ts)
bunx tsc -b                 # проверка типов
bun run preview             # предпросмотр сборки
```

## Переменные окружения

Описаны zod-схемой в `src/shared/config/env.ts`; при ошибке приложение падает на старте с перечнем полей.

| Переменная | По умолчанию | Что |
| --- | --- | --- |
| `VITE_API_BASE_URL` | пусто (тот же origin) | Origin API без `/api/v1` (пути уже есть в сгенерированном клиенте). В dev пусто: `/api` проксирует Vite |
| `VITE_API_PROXY_TARGET` | `http://localhost:3000` | Только dev-сервер: куда проксировать `/api` (в бандл не попадает) |
| `VITE_API_TIMEOUT_MS` | `15000` | Таймаут запроса, мс |
| `VITE_API_MOCK` | `false` (в `.env.development` — `true`) | `true` — API админки отвечает мок в памяти, бэкенд не нужен (только в dev) |

Читать конфигурацию нужно через `env` из `@/shared/config/env`, а не из `import.meta.env`.

## API: сгенерированный клиент и мок

Типы и клиент — из `backend/openapi.json`: `@pm/api-client` (`createApiClient`, `auth: "cookie"`). Вручную типы API не пишем.
UI вызывает только интерфейс `AdminApi` (`src/shared/api/admin-api.ts`) через `adminApi` из `@/shared/api`:
вход/выход/`/me`, свои сеансы, регионы, матрица прав, сотрудники офиса (список, создание, изменение, сброс пароля), операторы (список, карточка, журнал доступа, создание со ссылкой-приглашением, перевыпуск, отзыв ссылки, отвязка, восстановление).

- `real/real-admin-api.ts` — реальная реализация. Два клиента: `sessionClient` (вход, выход, `/me`; 401 — штатный ответ)
  и `apiClient` (остальное; любой 401 → `setUnauthorizedHandler` → сброс сессии → экран входа). Ошибки — `ApiError` с кодом.
- `mock/` — мок в памяти (`VITE_API_MOCK=true`, **только dev**): все исходы входа, `/me`, сеансы, регионы, матрица
  (копия матрицы бэкенда), сотрудники с фильтрами/пагинацией, `USER_ALREADY_EXISTS`, `LAST_SUPERADMIN`,
  `PASSWORD_POLICY_VIOLATION` (минимум 12 символов), 403 для не-суперадмина; операторы: 23 записи во всех состояниях доступа, `OPERATOR_PHONE_TAKEN`, `OPERATOR_STATE_CONFLICT`, 403 чужого региона, 503 «бот не настроен» (телефон, оканчивающийся на `0503`). Настройки: справочник SKU и категории, регионы/города/сети/маркеты, пары «наш магазин — маркет», наши магазины и их цены, параметры системы (28, проверка по типу и границам, `relation` для напоминания) и типы промо (порядок, встроенные защищены, исход `archived` у типа `used_…`). Журнал аудита (`/admin/audit`) не мокается —
  экрана нет. Учётные записи — `mock/seed.ts`, пароль у всех `Korzinka-2026`: `r.saidov` (супер), `d.yusupova` (менеджер,
  два региона), `l.nuriddinova` (утверждающий, один регион), `disabled.user` (403 «отключён»), `norole.user` (403 «без роли»).
  Корзины (AD-2.03/2.04): 4 корзины (KVI с тремя версиями и волнами, SKVI, First Price без расписания, архивная OLD), расписание, конкуренты, маркеты, версии, сравнение, предпросмотр следующей волны, «Создать волну сейчас» (идемпотентно). Загрузки xlsx (справочник SKU и версия корзины): имя файла с `error` даёт отчёт с ошибками построчно, с `outdated` — `IMPORT_OUTDATED` при применении, с `empty` — `IMPORT_FILE_INVALID`; шаблон скачивается как blob.
- Мок подгружается динамическим `import()` под `import.meta.env.DEV`, в production-сборку не попадает. Проверка:
  `bun run build && grep -rliE "r\.saidov|Korzinka-2026|createMockAdminApi|Старая корзина" dist` — пусто.
- Запросы идут на тот же origin (cookie-сессия, заголовок `Origin` для CSRF-защиты бэкенда): Vite проксирует `/api` на
  `VITE_API_PROXY_TARGET`; `http://localhost:5173` должен быть в `CORS_ORIGINS` бэкенда.
- Работа с реальным бэкендом: `VITE_API_MOCK=false` в `.env.development.local`.

Регион: `entities/region` (`RegionProvider` в `AppLayout`) держит выбранный регион в контексте, адресе `?region=` и localStorage;
данные читают `useRegion().regionId` (`undefined` — «Все регионы»).

Охранники маршрутов — `src/app/router/guards`: `RequireAuth` (401 → `/login?next=<адрес>`), `RequirePermission`
(права из `Me.permissions`, иначе экран «Нет прав доступа»). Право на раздел задано в `shared/config/access.ts`.

## Структура (feature-sliced)

```
src/
├── app/         провайдеры (i18n, Query, UiProvider), роутер, layout, стили (styles/index.css)
├── pages/       страницы-маршруты: pages/<имя>/{index.ts, ui/<Имя>Page.tsx}
├── widgets/     самостоятельные блоки экрана (app-header, staff-list, roles-matrix…)
├── features/    пользовательские сценарии (login, switch-language, manage-sessions, create/edit-staff…)
├── entities/    бизнес-сущности (session, region, office-user…)
└── shared/      api, config (env, routes, locales), i18n, lib, ui — только app-специфичное; общее берём из @pm/ui
```

Алиас `@/` → `src` (vite и tsconfig). Импорт между слоями — только вниз и через `index.ts` слайса.

## Язык

Порядок выбора: сохранённый в localStorage (`pm-admin-locale`) → язык браузера → русский.
Словари: общий `@pm/i18n` + локальные `src/shared/i18n/locales/{ru,uz,en}.json` (только ключи, которых нет в общем;
группы не должны совпадать с группами `@pm/i18n`). Узбекский — латиница по новому алфавиту: Ö, Ğ, Ş, Ç и тутуқ `ʼ` (U+02BC); `ʻ`, `sh`, `ch` не используются.
Ключи типизированы (`i18next.d.ts`). Переключатель — `features/switch-language` (`LanguageSwitch`), смена — `useLocale()`.

## Как добавить страницу

1. Добавьте путь в `src/shared/config/routes.ts`.
2. Добавьте ключ названия в `src/shared/i18n/locales/{ru,uz,en}.json` (или возьмите из `@pm/i18n`).
3. Создайте `src/pages/<имя>/ui/<Имя>Page.tsx` и `src/pages/<имя>/index.ts` (`export { <Имя>Page } …`).
4. Подключите в `src/app/router/router.tsx` строкой `lazyPage(ROUTES.<путь>, () => import("@/pages/<имя>").then((m) => m.<Имя>Page))`.
5. Файлы держите ≤ 250 строк, без захардкоженных строк, цветов и размеров — только i18n и токены темы.
