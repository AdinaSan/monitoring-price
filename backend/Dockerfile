# Образ backend (NestJS). Контекст сборки — КОРЕНЬ репозитория (bun-workspace):
#   docker build -f backend/Dockerfile -t pm-backend .
# Версии Node и bun — те же, что в разработке (.nvmrc, packageManager в package.json).
ARG NODE_VERSION=26
ARG BUN_VERSION=1.4.4

# --- Базовый слой: Node + bun для установки зависимостей ---
FROM node:${NODE_VERSION}-bookworm-slim AS base
ARG BUN_VERSION
RUN npm install --global "bun@${BUN_VERSION}" && bun --version
WORKDIR /app

# --- Манифесты всех workspace-пакетов: слой установки кэшируется, пока они не меняются ---
FROM base AS manifests
COPY package.json bun.lock ./
COPY admin/package.json admin/
COPY web-app/package.json web-app/
COPY backend/package.json backend/
COPY shared/api-client/package.json shared/api-client/
COPY shared/design-system/package.json shared/design-system/
COPY shared/eslint-config/package.json shared/eslint-config/
COPY shared/i18n/package.json shared/i18n/
COPY shared/ui/package.json shared/ui/

# --- Сборка: все зависимости backend (с dev) и nest build ---
FROM manifests AS build
# lefthook в prepare-скрипте корня в контейнере не нужен
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --ignore-scripts --filter backend
COPY shared/eslint-config shared/eslint-config
COPY backend backend
RUN bun run --cwd backend build

# --- Зависимости для production: без dev ---
FROM manifests AS prod-deps
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --production --ignore-scripts --filter backend
# bun (изолированные установки) кладёт зависимости workspace и в корневой, и в backend/node_modules
RUN mkdir -p /app/backend/node_modules

# --- Итоговый образ ---
FROM node:${NODE_VERSION}-bookworm-slim AS runtime
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    STORAGE_DIR=/data/storage
WORKDIR /app/backend

# Каталог хранилища принадлежит непривилегированному пользователю node (uid 1000);
# именованный том при первом монтировании наследует эти права.
RUN mkdir -p "$STORAGE_DIR" && chown -R node:node /data

COPY --from=prod-deps --chown=node:node /app/node_modules /app/node_modules
COPY --from=prod-deps --chown=node:node /app/backend/node_modules ./node_modules
COPY --from=build --chown=node:node /app/backend/dist ./dist
COPY --from=build --chown=node:node /app/backend/drizzle ./drizzle
COPY --chown=node:node backend/package.json ./package.json

USER node
EXPOSE 3000

# Liveness: /api/v1/health не ходит в БД и Redis. Готовность зависимостей (/health/ready) проверяет compose.
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]

# Миграции:  node dist/database/scripts/migrate.js
# Сид:       node dist/database/scripts/seed.js
CMD ["node", "dist/main.js"]
