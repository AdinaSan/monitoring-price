# Образ reverse-proxy: Caddy + собранные статические SPA (админка и Mini App).
# Контекст сборки — КОРЕНЬ репозитория:
#   docker build -f docker/caddy/Dockerfile -t pm-web .
# API-адрес в сборки не вшивается (VITE_API_BASE_URL пуст): SPA ходят на /api своего же домена,
# Caddy проксирует их в backend. Поэтому один образ работает на любых доменах (домены — только env Caddy).
ARG NODE_VERSION=26
ARG BUN_VERSION=1.4.4
ARG CADDY_VERSION=2

FROM node:${NODE_VERSION}-bookworm-slim AS build
ARG BUN_VERSION
RUN npm install --global "bun@${BUN_VERSION}" && bun --version
WORKDIR /app

COPY package.json bun.lock ./
COPY admin/package.json admin/
COPY web-app/package.json web-app/
COPY backend/package.json backend/
COPY shared/api-client/package.json shared/api-client/
COPY shared/design-system/package.json shared/design-system/
COPY shared/eslint-config/package.json shared/eslint-config/
COPY shared/i18n/package.json shared/i18n/
COPY shared/ui/package.json shared/ui/
# --ignore-scripts: prepare-скрипт корня ставит git-хуки (lefthook), в контейнере это не нужно
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --ignore-scripts

COPY shared shared
COPY admin admin
COPY web-app web-app
# Статьи «Обучения» — Markdown; если .dockerignore их отрежет, раздел соберётся пустым. Падаем сразу.
RUN ls admin/src/pages/help/content/ru/*.md >/dev/null
# build включает tsc -b и (для Mini App) проверку бюджета размера бандла
RUN bun run --cwd admin build && bun run --cwd web-app build
# Готовые .br и .gz рядом с файлами сборки: brotli максимального уровня меньше gzip на лету
COPY docker/caddy/precompress.mjs docker/caddy/
RUN node docker/caddy/precompress.mjs admin/dist/assets web-app/dist/assets

FROM caddy:${CADDY_VERSION}-alpine AS runtime
COPY docker/caddy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/admin/dist /srv/admin
COPY --from=build /app/web-app/dist /srv/app

# Проверка синтаксиса Caddyfile при сборке (значения env — заглушки, реальные задаются при запуске)
RUN ACME_EMAIL=ci@example.com ADMIN_DOMAIN=admin.example.com APP_DOMAIN=app.example.com \
    API_DOMAIN=api.example.com caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile

EXPOSE 80 443
