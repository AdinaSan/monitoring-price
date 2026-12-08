# Образ Telegram-бота (aiogram, Python 3.14, uv). Контекст сборки — папка bot/:
#   docker build -t pm-bot bot
ARG PYTHON_VERSION=3.14
ARG UV_VERSION=0.12.3

FROM ghcr.io/astral-sh/uv:${UV_VERSION} AS uv

# --- Сборка: виртуальное окружение с зависимостями и пакетом app ---
FROM python:${PYTHON_VERSION}-slim-bookworm AS build
COPY --from=uv /uv /usr/local/bin/uv
ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=never \
    UV_PROJECT_ENVIRONMENT=/opt/venv
WORKDIR /src

# Сначала только зависимости: слой кэшируется, пока pyproject.toml и uv.lock не менялись.
COPY pyproject.toml uv.lock ./
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --frozen --no-dev --no-install-project

COPY app ./app
# Сам пакет бота ставим без кеша uv: кеш собранного колеса проверяет только pyproject.toml,
# и при изменении одного кода в app/ в образ молча попадала бы старая сборка.
# Зависимости уже стоят в /opt/venv с предыдущего шага, поэтому повторно не скачиваются.
RUN uv sync --frozen --no-dev --no-editable --no-cache

# --- Итоговый образ: только venv, без uv и исходников сборки ---
FROM python:${PYTHON_VERSION}-slim-bookworm AS runtime
ENV PATH="/opt/venv/bin:$PATH" \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    LOG_FORMAT=json \
    LIVENESS_FILE=/tmp/bot-alive

RUN groupadd --system --gid 10001 bot \
    && useradd --system --uid 10001 --gid bot --no-create-home --shell /usr/sbin/nologin bot

COPY --from=build /opt/venv /opt/venv

USER bot
WORKDIR /home/bot

# Режим webhook слушает WEBHOOK_PORT (по умолчанию 8080); polling портов не открывает.
EXPOSE 8080

# Бот раз в LIVENESS_INTERVAL_SECONDS обновляет файл; свежий файл = цикл событий жив (polling и webhook).
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD ["python", "-m", "app.healthcheck"]

CMD ["python", "-m", "app"]
