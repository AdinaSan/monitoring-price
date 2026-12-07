"""Цикл потребителя outbox: чтение группы, параллельная обработка, reclaim, остановка."""

import asyncio
import time
from collections.abc import Awaitable, Callable

import structlog
from redis.exceptions import RedisError

from app.config.outbox import OutboxSettings
from app.services.outbox.processor import OutboxProcessor
from app.services.outbox.store import AUTOCLAIM_START, OutboxStore, StreamEntry

log = structlog.get_logger(__name__)

REDIS_ERROR_PAUSE_SECONDS = 1.0


class OutboxConsumer:
    """`XREADGROUP` + `XAUTOCLAIM`; каждая запись — своя задача, пауза одной не стопорит других."""

    def __init__(
        self,
        store: OutboxStore,
        processor: OutboxProcessor,
        settings: OutboxSettings,
        stop: asyncio.Event,
    ) -> None:
        self._store = store
        self._processor = processor
        self._s = settings
        self._stop = stop
        self._tasks: dict[str, asyncio.Task[None]] = {}
        self._last_reclaim = 0.0

    async def run(self) -> None:
        """Работает, пока не взведён `stop`; затем дожидается задач в полёте."""
        await self._until_ok(self._startup)
        while not self._stop.is_set():
            try:
                await self._tick()
            except RedisError as exc:
                log.error("outbox_redis_error", error=repr(exc))
                await self._pause(REDIS_ERROR_PAUSE_SECONDS)
        await self._drain()

    async def _startup(self) -> None:
        await self._store.ensure_group()
        for entry in await self._store.read_own_pending():
            self._spawn(entry)
        log.info("outbox_consumer_started", consumer=self._s.bot_outbox_consumer)

    async def _until_ok(self, action: Callable[[], Awaitable[None]]) -> None:
        while not self._stop.is_set():
            try:
                await action()
            except RedisError as exc:
                log.error("outbox_redis_error", error=repr(exc))
                await self._pause(REDIS_ERROR_PAUSE_SECONDS)
            else:
                return

    async def _tick(self) -> None:
        await self._reclaim_if_due()
        free = self._s.bot_outbox_max_in_flight - len(self._tasks)
        if free <= 0:
            await asyncio.wait(self._tasks.values(), return_when=asyncio.FIRST_COMPLETED)
            return
        read = asyncio.ensure_future(self._store.read_new(min(free, self._s.bot_outbox_batch_size)))
        stopper = asyncio.ensure_future(self._stop.wait())
        try:
            await asyncio.wait({read, stopper}, return_when=asyncio.FIRST_COMPLETED)
        finally:
            stopper.cancel()
        if not read.done():
            read.cancel()  # записи, уже выданные Redis, останутся в PEL и вернутся через reclaim
            return
        for entry in read.result():
            self._spawn(entry)

    async def _reclaim_if_due(self) -> None:
        now = time.monotonic()
        if now - self._last_reclaim < self._s.bot_outbox_reclaim_interval_seconds:
            return
        self._last_reclaim = now
        await self.reclaim()

    async def reclaim(self) -> int:
        """Забирает записи упавших/зависших потребителей; возвращает, сколько взято в работу."""
        cursor, claimed = AUTOCLAIM_START, 0
        while True:
            cursor, entries = await self._store.autoclaim(cursor)
            fresh = [e for e in entries if e.entry_id not in self._tasks]
            for entry in fresh:
                self._spawn(entry)
            claimed += len(fresh)
            if cursor == AUTOCLAIM_START:
                break
        if claimed:
            log.info("outbox_reclaimed", count=claimed)
        return claimed

    def _spawn(self, entry: StreamEntry) -> None:
        if entry.entry_id in self._tasks:
            return
        task = asyncio.create_task(self._run_entry(entry))
        self._tasks[entry.entry_id] = task
        task.add_done_callback(lambda _: self._tasks.pop(entry.entry_id, None))

    async def _run_entry(self, entry: StreamEntry) -> None:
        try:
            await self._processor.process(entry)
        except RedisError as exc:
            log.error("outbox_entry_redis_error", entry_id=entry.entry_id, error=repr(exc))
        except Exception:
            log.exception("outbox_entry_failed", entry_id=entry.entry_id)

    async def _pause(self, seconds: float) -> None:
        try:
            await asyncio.wait_for(self._stop.wait(), timeout=seconds)
        except TimeoutError:
            return

    async def _drain(self) -> None:
        """Остановка: задачи в полёте завершаются сами (паузы повторов прерываются `stop`)."""
        if self._tasks:
            await asyncio.gather(*self._tasks.values(), return_exceptions=True)
        log.info("outbox_consumer_stopped")
