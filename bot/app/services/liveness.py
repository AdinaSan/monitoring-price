"""Признак жизни бота для healthcheck контейнера: файл, который работающий бот регулярно «трогает».

Работает в обоих режимах (polling и webhook) и не зависит от доступности бэкенда: если цикл
событий завис, файл перестаёт обновляться и Docker помечает контейнер unhealthy.
"""

import asyncio
import contextlib
import time
from pathlib import Path

import structlog

log = structlog.get_logger(__name__)


def touch_liveness(path: Path) -> None:
    """Создаёт файл или обновляет его время изменения."""
    path.parent.mkdir(parents=True, exist_ok=True)
    path.touch()


def is_alive(path: Path, max_age_seconds: float, now: float | None = None) -> bool:
    """True, если файл есть и обновлялся не позже `max_age_seconds` назад."""
    try:
        modified = path.stat().st_mtime
    except OSError:
        return False
    current = time.time() if now is None else now
    return current - modified <= max_age_seconds


class LivenessRunner:
    """Фоновая задача: обновляет файл каждые `interval` секунд, пока жив цикл событий."""

    def __init__(self, path: Path, interval: float) -> None:
        self._path = path
        self._interval = interval
        self._task: asyncio.Task[None] | None = None

    def start(self) -> None:
        touch_liveness(self._path)
        self._task = asyncio.create_task(self._run(), name="bot-liveness")

    async def stop(self) -> None:
        if self._task is None:
            return
        self._task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await self._task
        self._path.unlink(missing_ok=True)

    async def _run(self) -> None:
        while True:
            await asyncio.sleep(self._interval)
            try:
                touch_liveness(self._path)
            except OSError as exc:
                log.warning("liveness_touch_failed", error=repr(exc))
