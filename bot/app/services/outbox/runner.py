"""Сборка потребителя и управление жизненным циклом рядом с polling/webhook."""

import asyncio

import structlog
from aiogram import Bot
from redis.asyncio import Redis

from app.clients import BackendClient
from app.config import Settings
from app.services.outbox.consumer import OutboxConsumer
from app.services.outbox.handlers.registry import build_registry
from app.services.outbox.limiter import RateLimiter
from app.services.outbox.processor import OutboxProcessor
from app.services.outbox.sender import TelegramSender
from app.services.outbox.store import OutboxStore
from app.services.templates import TemplateStore

log = structlog.get_logger(__name__)


class OutboxRunner:
    """Запускает потребителя фоновой задачей и останавливает её вместе с ботом."""

    def __init__(self, consumer: OutboxConsumer, stop: asyncio.Event, timeout: float) -> None:
        self._consumer = consumer
        self._stop = stop
        self._timeout = timeout
        self._task: asyncio.Task[None] | None = None

    def start(self) -> None:
        self._task = asyncio.create_task(self._consumer.run(), name="outbox-consumer")

    async def stop(self) -> None:
        """Штатная остановка с ожиданием задач в полёте; по таймауту — отмена."""
        self._stop.set()
        if self._task is None:
            return
        try:
            await asyncio.wait_for(self._task, timeout=self._timeout)
        except TimeoutError:
            log.warning("outbox_stop_timeout")
        except Exception:
            log.exception("outbox_consumer_crashed")


def build_outbox_runner(
    settings: Settings, bot: Bot, redis: Redis, backend: BackendClient
) -> OutboxRunner:
    """`redis` — клиент с `decode_responses=True`."""
    cfg = settings.outbox
    stop = asyncio.Event()
    store = OutboxStore(redis, cfg)
    limiter = RateLimiter(cfg.telegram_global_rate_per_second, cfg.telegram_chat_interval_seconds)
    sender = TelegramSender(bot, limiter, cfg.telegram_retry_after_max_waits)
    templates = TemplateStore(
        backend.get_notification_templates,
        ttl_seconds=cfg.bot_templates_cache_ttl_seconds,
        retry_seconds=cfg.bot_templates_retry_seconds,
    )
    processor = OutboxProcessor(
        store=store,
        registry=build_registry(settings, templates),
        sender=sender,
        backend=backend,
        settings=cfg,
        stop=stop,
    )
    consumer = OutboxConsumer(store, processor, cfg, stop)
    return OutboxRunner(consumer, stop, settings.shutdown_timeout_seconds)
