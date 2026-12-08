"""Настройки доставки уведомлений: outbox в Redis Streams и лимиты Telegram."""

import socket

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.config.constants import MS_PER_SECOND


class OutboxSettings(BaseSettings):
    """Потребитель `pm:bot:outbox`; контракт: backend/docs/contracts/realtime-events.md."""

    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore", case_sensitive=False
    )

    bot_outbox_enabled: bool = Field(
        default=True, description="Читать ли outbox (false — только диалоги)"
    )
    bot_outbox_stream: str = Field(default="pm:bot:outbox", min_length=1)
    bot_outbox_dead_stream: str = Field(default="pm:bot:outbox:dead", min_length=1)
    bot_outbox_group: str = Field(default="bot", min_length=1)
    bot_outbox_consumer: str = Field(
        default_factory=socket.gethostname,
        min_length=1,
        description="Имя потребителя в группе; по умолчанию hostname (уникально на реплику)",
    )
    bot_outbox_block_ms: int = Field(default=5000, ge=1, description="Блокировка XREADGROUP")
    bot_outbox_read_timeout_margin_seconds: float = Field(
        default=10.0,
        gt=0,
        description=(
            "Запас socket_timeout клиента outbox сверх блокировки XREADGROUP: без явного таймаута"
            " redis-py 8 обрывает блокирующее чтение через 5 с (TimeoutError на каждом цикле)"
        ),
    )
    bot_outbox_batch_size: int = Field(default=20, ge=1, description="Записей за один XREADGROUP")
    bot_outbox_max_in_flight: int = Field(
        default=100, ge=1, description="Сколько записей обрабатывается одновременно"
    )
    bot_outbox_max_attempts: int = Field(default=5, ge=1, description="Попыток до dead-letter")
    bot_outbox_retry_delay_seconds: float = Field(
        default=2.0, ge=0, description="Пауза перед повтором; растёт вдвое с каждой попыткой"
    )
    bot_outbox_idempotency_ttl_seconds: int = Field(
        default=7 * 24 * 3600, ge=1, description="Сколько помнить обработанные id"
    )
    bot_outbox_reclaim_idle_ms: int = Field(
        default=60_000,
        ge=1,
        description="Простой записи в PEL, после которого её забирают (XAUTOCLAIM)",
    )
    bot_outbox_reclaim_interval_seconds: float = Field(default=30.0, gt=0)
    bot_outbox_max_listed_stores: int = Field(
        default=10, ge=1, description="Сколько маркетов перечислять в «Новом задании»"
    )
    bot_outbox_max_listed_rows: int = Field(
        default=10, ge=1, description="Сколько строк перечислять в «Вернули на доработку»"
    )
    bot_templates_cache_ttl_seconds: float = Field(
        default=300.0, gt=0, description="Как часто обновлять тексты уведомлений с бэкенда"
    )
    bot_templates_retry_seconds: float = Field(
        default=30.0, gt=0, description="Пауза до новой попытки после сбоя загрузки шаблонов"
    )
    bot_lock_timeout_minutes: int = Field(
        default=180,
        ge=1,
        description="Таймаут блокировки маркета (параметр системы); считаем «не было активности»",
    )
    telegram_global_rate_per_second: float = Field(default=30.0, gt=0)
    telegram_chat_interval_seconds: float = Field(default=1.0, ge=0)
    telegram_retry_after_max_waits: int = Field(
        default=10, ge=1, description="Сколько раз подряд ждать RetryAfter, не считая попытку"
    )

    @property
    def bot_outbox_socket_timeout_seconds(self) -> float:
        """Таймаут сокета клиента outbox: заведомо дольше блокирующего XREADGROUP."""
        block_seconds = self.bot_outbox_block_ms / MS_PER_SECOND
        return block_seconds + self.bot_outbox_read_timeout_margin_seconds
