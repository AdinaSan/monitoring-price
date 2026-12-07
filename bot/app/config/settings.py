"""Настройки бота из переменных окружения и `.env`."""

import re
from enum import StrEnum
from functools import lru_cache
from pathlib import Path
from typing import Any, Self

from pydantic import Field, HttpUrl, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.config.constants import (
    DEFAULT_INVITATION_TTL_HOURS,
    DEFAULT_LIVENESS_FILE,
    DEFAULT_LIVENESS_INTERVAL_SECONDS,
    DEFAULT_LIVENESS_MAX_AGE_SECONDS,
    DEFAULT_SENTRY_ENVIRONMENT,
    DEFAULT_STRANGER_TTL_SECONDS,
    DEFAULT_TIMEZONE,
    SECONDS_PER_HOUR,
    WEBHOOK_SECRET_PATTERN,
    Language,
)
from app.config.outbox import OutboxSettings


class BotMode(StrEnum):
    """Режим получения обновлений от Telegram."""

    POLLING = "polling"
    WEBHOOK = "webhook"


class LogFormat(StrEnum):
    """Формат логов."""

    CONSOLE = "console"
    JSON = "json"


class Settings(BaseSettings):
    """Все параметры бота; значения по умолчанию безопасны для разработки."""

    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore", case_sensitive=False
    )

    bot_token: SecretStr = Field(description="Токен бота от BotFather")
    bot_mode: BotMode = BotMode.POLLING

    webhook_base_url: HttpUrl | None = Field(default=None, description="Публичный https-адрес")
    webhook_path: str = Field(default="/telegram/webhook", pattern=r"^/\S*$")
    webhook_secret: SecretStr | None = None
    webhook_host: str = "0.0.0.0"  # все интерфейсы: внутри контейнера
    shutdown_timeout_seconds: float = Field(default=30.0, ge=0)
    webhook_port: int = Field(default=8080, ge=1, le=65535)
    health_path: str = Field(default="/health", pattern=r"^/\S*$")

    backend_api_url: HttpUrl = Field(description="Корень API бэкенда, например .../api/v1")
    backend_service_token: SecretStr = Field(description="Сервисный токен внутреннего API")
    backend_timeout_seconds: float = Field(default=10.0, gt=0)
    backend_max_retries: int = Field(default=2, ge=0, le=10)
    backend_retry_backoff_seconds: float = Field(default=0.5, ge=0)

    bot_heartbeat_interval_seconds: float = Field(
        default=60.0,
        gt=0,
        description="Как часто бот шлёт heartbeat бэкенду (статус «онлайн» в админке, BOT-4.06)",
    )

    redis_url: str = "redis://localhost:6379/0"
    mini_app_url: HttpUrl = Field(description="Адрес Mini App для кнопки меню")
    log_level: str = Field(default="INFO", pattern=r"^(DEBUG|INFO|WARNING|ERROR|CRITICAL)$")
    log_format: LogFormat = LogFormat.CONSOLE
    default_language: Language = Language.RU

    invitation_ttl_hours: int = Field(
        default=DEFAULT_INVITATION_TTL_HOURS,
        ge=1,
        description="Срок приглашения для текста «ссылка устарела», если бэкенд не прислал свой",
    )
    stranger_reply_ttl_seconds: int = Field(
        default=DEFAULT_STRANGER_TTL_SECONDS,
        ge=1,
        description="Сколько помнить, что постороннему уже ответили «только по приглашению»",
    )
    fsm_ttl_seconds: int = Field(
        default=DEFAULT_INVITATION_TTL_HOURS * SECONDS_PER_HOUR,
        ge=1,
        description="Время жизни состояния «ждём контакт» в Redis",
    )

    mini_app_direct_link: HttpUrl | None = Field(
        default=None,
        description="Ссылка t.me/<bot>/<app> для кнопок с startapp; без неё — web_app-кнопка",
    )
    display_timezone: str = Field(
        default=DEFAULT_TIMEZONE, description="Часовой пояс дат в сообщениях"
    )
    outbox: OutboxSettings = Field(default_factory=OutboxSettings)

    sentry_dsn: SecretStr | None = Field(
        default=None, description="DSN Sentry; пусто — отправка ошибок выключена (no-op)"
    )
    sentry_environment: str = Field(
        default=DEFAULT_SENTRY_ENVIRONMENT, min_length=1, description="Окружение в Sentry"
    )
    sentry_release: str | None = Field(default=None, description="Версия релиза для Sentry")
    sentry_traces_sample_rate: float = Field(
        default=0.0, ge=0, le=1, description="Доля трассировок (0 — не собирать)"
    )

    liveness_file: Path = Field(
        default=Path(DEFAULT_LIVENESS_FILE),
        description="Файл, mtime которого обновляет работающий бот; читает healthcheck контейнера",
    )
    liveness_interval_seconds: float = Field(
        default=DEFAULT_LIVENESS_INTERVAL_SECONDS, gt=0, description="Как часто обновлять файл"
    )
    liveness_max_age_seconds: float = Field(
        default=DEFAULT_LIVENESS_MAX_AGE_SECONDS,
        gt=0,
        description="Файл старше этого значения — бот считается зависшим",
    )

    @field_validator(
        "webhook_base_url",
        "webhook_secret",
        "mini_app_direct_link",
        "sentry_dsn",
        "sentry_release",
        mode="before",
    )
    @classmethod
    def _empty_to_none(cls, value: Any) -> Any:
        """Пустая строка из env-файла (`VAR=`) означает «не задано»."""
        if isinstance(value, str) and not value.strip():
            return None
        return value

    @model_validator(mode="after")
    def _check_webhook(self) -> Self:
        """В webhook-режиме нужны публичный адрес и корректный секрет."""
        if self.bot_mode is not BotMode.WEBHOOK:
            return self
        if self.webhook_base_url is None or self.webhook_secret is None:
            raise ValueError("WEBHOOK_BASE_URL и WEBHOOK_SECRET обязательны при BOT_MODE=webhook")
        if not re.fullmatch(WEBHOOK_SECRET_PATTERN, self.webhook_secret.get_secret_value()):
            raise ValueError("WEBHOOK_SECRET: допустимы A-Z a-z 0-9 _ -, длина 1-256")
        return self

    @property
    def webhook_url(self) -> str:
        """Полный адрес, который регистрируется в Telegram."""
        if self.webhook_base_url is None:
            raise ValueError("WEBHOOK_BASE_URL не задан")
        return f"{str(self.webhook_base_url).rstrip('/')}{self.webhook_path}"


@lru_cache
def get_settings() -> Settings:
    """Загружает настройки один раз на процесс."""
    return Settings()  # обязательные поля читаются из окружения
