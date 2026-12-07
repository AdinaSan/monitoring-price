# Tasks — мониторинг цен Korzinka

Здесь живёт план разработки и статус каждой задачи. Файлы обновляются по ходу работы: как только задача взята в работу или закрыта, её статус меняется в соответствующем файле, а сводка ниже пересчитывается командой:

```bash
python3 Tasks/progress.py
```

## Файлы

| Файл | Что внутри |
| --- | --- |
| [sprints.md](sprints.md) | План по спринтам: даты, цель, что входит, критерий готовности |
| [common.md](common.md) | Общее: монорепо, инфраструктура, дизайн-система, i18n, CI, деплой, пилот |
| [backend.md](backend.md) | NestJS-бэкенд: модель данных, API, бизнес-логика, фоновые задачи |
| [admin.md](admin.md) | Админка (React): экраны офиса |
| [web-app.md](web-app.md) | Telegram Mini App оператора (React) |
| [bot.md](bot.md) | Telegram-бот (Python) |
| [questions.md](questions.md) | Пробелы ТЗ и открытые вопросы — обсуждаем и закрываем |
| [agents.md](agents.md) | Параллельная работа суб-агентов: модели по сложности, волны, правила |

## Статусы

| Значок | Статус |
| --- | --- |
| ⬜ | Не начато |
| 🔄 | В работе |
| ✅ | Готово |
| ⛔ | Заблокировано (причина — в описании или в questions.md) |
| 💬 | Нужно обсудить перед стартом |

ID задачи: `<проект>-<спринт>.<номер>`, например `BE-3.05` — бэкенд, спринт 3, задача 5. Спринты 7+ — этап 2, спринты 11+ — этап 3.

## Прогресс

<!-- progress:start -->
| Проект | Всего | ✅ | 🔄 | ⬜ | ⛔ | 💬 | Готово |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Общее | 32 | 17 | 4 | 10 | 1 | 0 | 53% |
| Бэкенд | 96 | 76 | 4 | 15 | 0 | 1 | 79% |
| Админка | 44 | 31 | 1 | 11 | 0 | 1 | 70% |
| Mini App | 31 | 28 | 0 | 3 | 0 | 0 | 90% |
| Бот | 25 | 22 | 1 | 2 | 0 | 0 | 88% |
| **Итого** | **228** | **174** | **10** | **41** | **1** | **2** | **76%** |
<!-- progress:end -->

## Стек и версии

Только стабильные релизы (без beta/rc), проверено 5 декабря 2026.

| Часть | Технологии |
| --- | --- |
| Рантайм JS | Node.js 26 LTS, пакетный менеджер **bun 1.4** во всех JS-проектах |
| Язык | TypeScript 6.0 (см. Q-10 про TS 7) |
| Backend | NestJS 12.6, Drizzle ORM 0.45 + drizzle-kit, PostgreSQL 19, Redis 8 + BullMQ 6, zod 4, argon2, exceljs, sharp, pino, подробный Swagger/OpenAPI (@nestjs/swagger 12 + Scalar UI) |
| UI-фреймворк | **shadcn/ui 4** (Base UI / Radix) + **Tailwind CSS 4.3**, тема из токенов дизайн-системы; **vaul** — bottom sheet на мобильных; sonner — тосты; react-day-picker 10 — календари |
| Админка | React 19.3, Vite 8.4, React Router 8, TanStack Query 5 + Table 9, react-hook-form + zod, i18next, Recharts 3, lucide-react |
| Mini App | React 19.3, Vite 8.4, @telegram-apps/sdk-react 3, TanStack Query 5, Dexie 4 (офлайн-очередь), i18next |
| Бот | Python 3.14, uv, aiogram 3.34, pydantic-settings, httpx, redis-py 8, ruff, mypy, pytest |
| API-клиент | Генерация из OpenAPI бэкенда (openapi-typescript + openapi-fetch) для админки и Mini App |
| Инфраструктура | Docker Compose (dev и prod), Caddy/nginx + HTTPS, Sentry, ежедневные бэкапы PostgreSQL |

## Архитектура (кратко)

```
 Telegram ──webhook──▶ bot (Python, aiogram) ──internal API──▶ ┐
                         ▲                                     │
                         └──── Redis Streams (outbox) ◀────────┤
                                                               ▼
 Mini App (React) ──/api/v1/app (initData)──▶  backend (NestJS) ──▶ PostgreSQL 19
 Админка (React)  ──/api/v1/admin (сессия)──▶     │  SSE, BullMQ ──▶ Redis 8
                                                  └──▶ локальное файловое хранилище (фото, xlsx)
```

- Вся бизнес-логика — в бэкенде. Бот только общается с Telegram: вход по приглашению и доставка уведомлений.
- Бэкенд кладёт уведомления в Redis Stream, бот читает их через consumer group и подтверждает доставку — ни одно сообщение не теряется при перезапуске.
- Фоновые задачи (волны по расписанию, автоосвобождение маркетов, напоминания, экспорт, очистка фото) — BullMQ, часовой пояс Asia/Tashkent.
- Файлы хранятся локально за абстракцией storage, чтобы позже без переделок перейти на S3.
- Дизайн-система «Мониторинг цен» (токены, шрифт Korzinka) общая для админки и Mini App: токены подключаются в тему Tailwind, компоненты shadcn/ui стилизуются под макеты.
- Оба фронтенда mobile-first: на телефоне диалоги, меню, выпадающие списки, календари и подтверждения открываются bottom sheet снизу.

Правила кода и архитектуры для всех проектов — в [CLAUDE.md](../CLAUDE.md) в корне.
