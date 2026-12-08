# web-app — Telegram Mini App оператора

React 19 + Vite 8 + Tailwind CSS 4, UI-кит `@pm/ui` и токены `@pm/design-system`, словари `@pm/i18n`, Telegram SDK (`@telegram-apps/sdk-react`).
Правила разработки — в [CLAUDE.md](../CLAUDE.md). Задачи — [Tasks/web-app.md](../Tasks/web-app.md).

## Команды

```bash
bun install            # из корня монорепо
cd web-app
cp .env.example .env   # необязательно: у всех переменных есть значения по умолчанию
bun run dev            # http://localhost:5173
bun run build          # tsc -b + vite build
bun run lint
bun run test           # Vitest + Testing Library (jsdom)
bunx tsc -b
```

## Структура (feature-sliced)

```
src/
├── app/        провайдеры, роутер, стили, запуск Telegram SDK (app/telegram)
├── pages/      экраны: tasks, sku-list, sku-card, photos, summary, system-state
├── widgets/    collect-header, action-bar
├── features/   sku-search
├── entities/   sku (SkuRow), task (TaskCard)
└── shared/     api (типы), config (env, константы), i18n, lib, mocks, ui
```

Сканер штрихкода (этап 2) — `pages/scanner`, `features/scan-barcode`, `shared/lib/barcode`; контракт API для бэкенда —
[docs/scan-contract.md](docs/scan-contract.md). Запасной распознаватель zxing грузится отдельным чанком только там,
где нет встроенного `BarcodeDetector`.

Алиас `@/` = `src/`. Строки интерфейса — из `@pm/i18n`; чего там нет, лежит в `src/shared/i18n/messages/*` под ключом `app`.

## Telegram SDK и язык

- Весь доступ к SDK — через фасад `src/shared/lib/telegram` (фичи и страницы SDK не импортируют). Запуск и привязка к роутеру — `src/app/telegram`.
- Safe area и viewport: SDK привязывает `--tg-viewport-*`, `src/app/styles/index.css` сводит их в `--app-inset-top/bottom` (утилиты `pt-app-inset`, `pb-app-inset`).
- Несохранённые данные формы: `useUnsavedChanges(isDirty)` из `@/shared/lib/unsaved-changes` включает подтверждение закрытия Mini App.
- Язык: приоритет «профиль на сервере (WA-1.02) → сохранённый выбор (CloudStorage → localStorage) → `language_code` Telegram → ru». Таблица соответствия — `TELEGRAM_LANGUAGE_TO_LOCALE` в `src/shared/i18n/locale.ts`.

## Переменные окружения

См. `.env.example`; схема и значения по умолчанию — `src/shared/config/env.ts` (zod).

## Запуск вне Telegram (dev)

`bun run dev` открывает приложение в обычном браузере. В dev-сборке при отсутствии Telegram включается
мок окружения (`mockTelegramEnv`, `src/app/telegram/mock-env.ts`) с фиктивным initData (пользователь `Dev Operator`,
подпись `mock-hash` — backend её не примет). Язык мок-пользователя задаёт `VITE_MOCK_TELEGRAM_LANGUAGE` (`ru` | `uz` | `en`).
Мок отвечает на запросы viewport / safe area / тема, остальные вызовы SDK игнорирует, поэтому BackButton и цвета шапки
вне Telegram визуально не проявляются. В prod-сборке вне Telegram показывается экран «Откройте через Telegram».

Для мобильного вида откройте DevTools → Device Toolbar (390×844). Mini App всегда светлая (Q-13).

## Проверка в настоящем Telegram через HTTPS-туннель

Telegram открывает Mini App только по HTTPS. Запускаем dev-сервер и пробрасываем его наружу (команды только для справки):

1. `bun run dev` (порт 5173; `server.allowedHosts` в `vite.config.ts` пропускает любые хосты туннеля).
2. В другом терминале один из вариантов:
   - `cloudflared tunnel --url http://localhost:5173` — в выводе будет адрес вида `https://<random>.trycloudflare.com`;
   - `ngrok http 5173` — адрес вида `https://<random>.ngrok-free.app`.
3. В [@BotFather](https://t.me/BotFather): `/mybots` → бот → Bot Settings → Menu Button → указать HTTPS-адрес туннеля
   (или `/newapp` для Direct Link Mini App).
4. Откройте бота в Telegram и нажмите кнопку меню. Внутри Telegram мок не включается — используются реальные initData, viewport и safe area.
5. Адрес туннеля меняется при каждом запуске — обновляйте его в BotFather. Не публикуйте адрес туннеля и не держите его открытым без необходимости.
