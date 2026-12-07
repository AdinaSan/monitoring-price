# Мониторинг цен Korzinka

Сбор цен конкурентов операторами в Telegram Mini App, проверка в веб-админке, прайс-индекс и выгрузка в xlsx.

| Папка | Что |
| --- | --- |
| `backend/` | NestJS API и бизнес-логика |
| `admin/` | Админка офиса (React) |
| `web-app/` | Telegram Mini App оператора (React) |
| `bot/` | Telegram-бот (Python) |
| `shared/` | Общая дизайн-система, UI-кит и словари |
| `docs/` | ТЗ, дизайн-система, макеты, образцы Excel |
| `Tasks/` | План по спринтам и статусы задач |

## Требования

- Node.js 26 (`.nvmrc`), bun 1.4 — для всех JS/TS-проектов
- Python 3.14 (`.python-version`), uv — для бота
- Docker — для PostgreSQL и Redis в разработке

## Линтинг и форматирование

| Команда | Что делает |
| --- | --- |
| `bun run lint` | ESLint во всех workspace (`admin`, `web-app`, `backend`, `shared/*`) |
| `bun run format` | Prettier: привести файлы репозитория к конфигу |
| `bun run format:check` | Prettier: только проверка без записи |
| `uv run --project bot ruff check` | Линтинг бота (`ruff format --check` — проверка форматирования) |

- Общие правила ESLint живут в пакете `shared/eslint-config` (`@pm/eslint-config`). Пресеты `base` (TypeScript strict, запрет `any` и `as`, лимит размера файла), `react`, `node` и `nest` подключаются в `eslint.config.*` каждого проекта. Хелпер `tailwind({ entryPoint, rootDir })` (eslint-plugin-better-tailwindcss) падает на неизвестных Tailwind-классах: Tailwind 4 молча их игнорирует.
- Prettier-конфиг — `.prettierrc.json` в корне, исключения — `.prettierignore`. Для `backend/` действует отдельный override.
- Pre-commit хук на [lefthook](https://lefthook.dev) (`lefthook.yml`) проверяет только staged-файлы: ESLint затронутого workspace, Prettier и ruff для `bot/`. Сборки и тесты в хуке не запускаются. Хук ставится при `bun install` (скрипт `prepare`).
- Экстренный пропуск хука: `LEFTHOOK=0 git commit ...` или `git commit --no-verify`. Использовать только осознанно — нарушения исправить отдельным коммитом.

Правила разработки — [CLAUDE.md](CLAUDE.md), план и статусы — [Tasks/README.md](Tasks/README.md).
