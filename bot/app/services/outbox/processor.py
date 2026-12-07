"""Обработка одной записи outbox: проверка, дедупликация, доставка, повторы, dead-letter."""

import asyncio
from collections.abc import Awaitable, Callable, Mapping

import structlog
from pydantic import ValidationError

from app.clients import BackendApiError, BackendClient, BackendError
from app.config.constants import Language
from app.config.outbox import OutboxSettings
from app.i18n import Translator, get_translator
from app.services.outbox.handlers.base import OutboxHandler
from app.services.outbox.models import (
    BotBlockedError,
    DeadReason,
    OutboxEvent,
    PermanentDeliveryError,
    TransientDeliveryError,
)
from app.services.outbox.sender import TelegramSender
from app.services.outbox.store import OutboxStore, StreamEntry

log = structlog.get_logger(__name__)

HTTP_NOT_FOUND = 404

type Translators = Callable[[Language], Translator]


class OutboxProcessor:
    """Гарантии: запись либо доставлена/отклонена и подтверждена, либо остаётся в PEL.

    Попытки считаем в Redis (`<stream>:attempts:<id>`), а не по `times_delivered` из XPENDING:
    счётчик доставок растёт и от падений реплики, и от XAUTOCLAIM, и от пересборки PEL — это не
    ошибки доставки. Счётчик переживает рестарты и переходы записи между потребителями.
    """

    def __init__(
        self,
        *,
        store: OutboxStore,
        registry: Mapping[str, OutboxHandler],
        sender: TelegramSender,
        backend: BackendClient,
        settings: OutboxSettings,
        stop: asyncio.Event,
        translators: Translators = get_translator,
        sleep: Callable[[float], Awaitable[None]] = asyncio.sleep,
    ) -> None:
        self._store = store
        self._registry = registry
        self._sender = sender
        self._backend = backend
        self._s = settings
        self._stop = stop
        self._translators = translators
        self._sleep = sleep

    async def process(self, entry: StreamEntry) -> None:
        """Доводит запись до ACK (доставлена, заблокирован, dead-letter) или оставляет в PEL."""
        try:
            event = OutboxEvent.model_validate(entry.fields)
        except ValidationError as exc:
            await self._dead(entry, DeadReason.INVALID_MESSAGE, 0, str(exc))
            return
        if await self._store.is_done(event.id):
            log.info("outbox_duplicate", event_id=event.id)
            await self._store.ack(entry.entry_id)
            return
        handler = self._registry.get(event.type)
        if handler is None:
            await self._dead(entry, DeadReason.UNKNOWN_TYPE, 0, event.type)
            return
        await self._deliver_with_retries(entry, event, handler)

    async def _deliver_with_retries(
        self, entry: StreamEntry, event: OutboxEvent, handler: OutboxHandler
    ) -> None:
        while True:
            try:
                await self._deliver(event, handler)
            except PermanentDeliveryError as exc:
                attempts = await self._store.attempts(event.id)
                await self._dead(entry, exc.reason, attempts, exc.detail)
                return
            except (TransientDeliveryError, BackendError) as exc:
                if not await self._after_failure(entry, event, repr(exc)):
                    return
            except Exception as exc:
                log.exception("outbox_unexpected_error", event_id=event.id)
                if not await self._after_failure(entry, event, repr(exc)):
                    return
            else:
                await self._store.mark_done(event.id)
                await self._store.ack(entry.entry_id)
                log.info("outbox_delivered", event_id=event.id, type=event.type)
                return

    async def _after_failure(self, entry: StreamEntry, event: OutboxEvent, error: str) -> bool:
        """Считает попытку; True — повторить, False — запись завершена или оставлена в PEL."""
        attempts = await self._store.add_attempt(event.id)
        log.warning("outbox_attempt_failed", event_id=event.id, attempt=attempts, error=error)
        if attempts >= self._s.bot_outbox_max_attempts:
            await self._dead(entry, DeadReason.MAX_ATTEMPTS, attempts, error)
            return False
        return await self._wait(self._s.bot_outbox_retry_delay_seconds * 2 ** (attempts - 1))

    async def _wait(self, seconds: float) -> bool:
        """Пауза перед повтором; False, если бот останавливается (запись остаётся в PEL)."""
        if self._stop.is_set():
            return False
        try:
            await asyncio.wait_for(self._stop.wait(), timeout=seconds)
        except TimeoutError:
            await self._sleep(0)
            return True
        return False

    async def _deliver(self, event: OutboxEvent, handler: OutboxHandler) -> None:
        message = await handler.build(event, self._translators(event.language))
        if message is None:
            log.info("outbox_skipped_disabled", event_id=event.id, type=event.type)
            return
        try:
            await self._sender.send(event.telegram_id, message)
        except BotBlockedError:
            await self._report_blocked(event)

    async def _report_blocked(self, event: OutboxEvent) -> None:
        """Сообщает бэкенду о блокировке; 404 (пользователя нет) — не ошибка. Остальное — повтор."""
        log.warning("bot_blocked_by_user", telegram_id=event.telegram_id, event_id=event.id)
        try:
            await self._backend.mark_blocked(event.telegram_id)
        except BackendApiError as exc:
            if exc.status_code != HTTP_NOT_FOUND:
                raise

    async def _dead(
        self, entry: StreamEntry, reason: DeadReason, attempts: int, detail: str
    ) -> None:
        log.error("outbox_dead_letter", entry_id=entry.entry_id, reason=reason.value, detail=detail)
        await self._store.dead_letter(entry.fields, reason.value, attempts, detail)
        await self._store.ack(entry.entry_id)
