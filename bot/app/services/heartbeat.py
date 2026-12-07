"""Heartbeat бота: фоновая задача, которая периодически сообщает бэкенду «я жив» (BOT-4.06)."""

import asyncio
import contextlib
from typing import Protocol

import structlog

log = structlog.get_logger(__name__)


class HeartbeatSender(Protocol):
    """Что нужно от клиента бэкенда."""

    async def send_heartbeat(self) -> None: ...


class HeartbeatRunner:
    """Шлёт пульс сразу при старте и затем каждые `interval` секунд.

    Сбой пульса только пишется в лог: бот продолжает работать, следующий пульс — через интервал.
    """

    def __init__(self, backend: HeartbeatSender, interval: float) -> None:
        self._backend = backend
        self._interval = interval
        self._stop = asyncio.Event()
        self._task: asyncio.Task[None] | None = None

    def start(self) -> None:
        self._task = asyncio.create_task(self._run(), name="bot-heartbeat")

    async def stop(self) -> None:
        self._stop.set()
        if self._task is None:
            return
        self._task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await self._task

    async def beat(self) -> None:
        """Один пульс; любые ошибки логируются и не пробрасываются."""
        try:
            await self._backend.send_heartbeat()
        except Exception as exc:
            log.warning("heartbeat_failed", error=repr(exc))

    async def _run(self) -> None:
        while not self._stop.is_set():
            await self.beat()
            try:
                await asyncio.wait_for(self._stop.wait(), timeout=self._interval)
            except TimeoutError:
                continue
