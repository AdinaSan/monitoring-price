"""Общие заглушки для тестов outbox: fakeredis, бот, бэкенд, записи потока."""

import asyncio
import json
from datetime import UTC, datetime
from typing import Any
from unittest.mock import AsyncMock

import fakeredis
from aiogram import Bot
from aiogram.methods import SendMessage
from conftest import make_settings
from redis.asyncio import Redis

from app.clients import BackendClient
from app.config import Settings
from app.config.outbox import OutboxSettings
from app.services.outbox.handlers.registry import build_registry
from app.services.outbox.limiter import RateLimiter
from app.services.outbox.processor import OutboxProcessor
from app.services.outbox.sender import TelegramSender
from app.services.outbox.store import OutboxStore, StreamEntry
from app.services.templates import TemplatesResponse, TemplateStore
from app.services.templates.defaults import builtin_templates

CHAT_ID = 777
TASK_ID = "7b0c1d2e-aaaa-bbbb-cccc-000000000001"
SEND_METHOD = SendMessage(chat_id=CHAT_ID, text="x")


def outbox_settings(**overrides: Any) -> OutboxSettings:
    """Быстрые настройки: без пауз повтора, короткая блокировка чтения."""
    base: dict[str, Any] = {
        "bot_outbox_retry_delay_seconds": 0,
        "bot_outbox_block_ms": 20,
        "bot_outbox_reclaim_idle_ms": 10,
        "bot_outbox_reclaim_interval_seconds": 0.01,
        "bot_outbox_consumer": "c1",
    }
    return OutboxSettings(_env_file=None, **{**base, **overrides})


def make_redis() -> Redis:
    return fakeredis.FakeAsyncRedis(decode_responses=True)


def event_fields(
    event_id: str = "e1",
    *,
    type_: str = "task.assigned",
    language: str = "ru",
    payload: dict[str, object] | None = None,
    telegram_id: int = CHAT_ID,
) -> dict[str, str]:
    """Поля записи по контракту: `payload` — JSON-строка."""
    body = payload or {
        "wave_number": "2026-W51",
        "basket_name": "KVI",
        "deadline": "2027-01-14T00:00:00+05:00",
        "tasks": [{"task_id": TASK_ID, "store_name": "Чиланзар"}],
    }
    return {
        "id": event_id,
        "type": type_,
        "telegram_id": str(telegram_id),
        "language": language,
        "payload": json.dumps(body),
        "created_at": datetime.now(UTC).isoformat(),
    }


async def add_event(redis: Redis, stream: str, **kwargs: Any) -> str:
    return str(await redis.xadd(stream, event_fields(**kwargs)))


class Harness:
    """Процессор с fakeredis, мок-ботом и мок-бэкендом."""

    def __init__(self, settings: OutboxSettings | None = None) -> None:
        self.cfg = settings or outbox_settings()
        self.redis = make_redis()
        self.store = OutboxStore(self.redis, self.cfg)
        self.bot = AsyncMock(spec=Bot)
        self.backend = AsyncMock(spec=BackendClient)
        self.stop = asyncio.Event()
        self.sleeps: list[float] = []
        self.now = 0.0

        async def fake_sleep(seconds: float) -> None:
            self.sleeps.append(seconds)
            self.now += seconds

        self.limiter = RateLimiter(
            self.cfg.telegram_global_rate_per_second,
            self.cfg.telegram_chat_interval_seconds,
            clock=lambda: self.now,
            sleep=fake_sleep,
        )
        self.sender = TelegramSender(
            self.bot, self.limiter, self.cfg.telegram_retry_after_max_waits
        )
        settings_full: Settings = make_settings()
        self.templates_response: TemplatesResponse = builtin_templates()
        self.templates = TemplateStore(self._fetch_templates, ttl_seconds=300, retry_seconds=30)
        self.processor = OutboxProcessor(
            store=self.store,
            registry=build_registry(settings_full, self.templates),
            sender=self.sender,
            backend=self.backend,
            settings=self.cfg,
            stop=self.stop,
        )

    async def _fetch_templates(self) -> TemplatesResponse:
        return self.templates_response

    async def enqueue_and_read(self, **kwargs: Any) -> StreamEntry:
        """Кладёт запись в поток и читает её группой, как потребитель."""
        await self.store.ensure_group()
        await add_event(self.redis, self.cfg.bot_outbox_stream, **kwargs)
        entries = await self.store.read_new(10)
        return entries[-1]

    async def pending(self) -> int:
        info: Any = await self.redis.xpending(self.cfg.bot_outbox_stream, self.cfg.bot_outbox_group)
        return int(info["pending"])

    async def dead(self) -> list[dict[str, str]]:
        raw: Any = await self.redis.xrange(self.cfg.bot_outbox_dead_stream)
        return [fields for _, fields in raw]
