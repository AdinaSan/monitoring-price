"""Ограничитель скорости отправки: общий лимит Telegram и интервал на чат."""

import asyncio
import time
from collections.abc import Awaitable, Callable

PRUNE_EVERY = 1024


class RateLimiter:
    """Резервирует слоты: сначала интервал на чат, затем общий поток сообщений.

    Время и сон передаются снаружи, поэтому в тестах лимитер работает без реального ожидания.
    """

    def __init__(
        self,
        global_rate: float,
        chat_interval: float,
        *,
        clock: Callable[[], float] = time.monotonic,
        sleep: Callable[[float], Awaitable[None]] = asyncio.sleep,
    ) -> None:
        self._global_interval = 1 / global_rate
        self._chat_interval = chat_interval
        self._clock = clock
        self._sleep = sleep
        self._global_next = 0.0
        self._paused_until = 0.0
        self._chat_next: dict[int, float] = {}
        self._calls = 0

    def pause(self, seconds: float) -> None:
        """Общая пауза после 429 `RetryAfter`: ждут все отправители."""
        self._paused_until = max(self._paused_until, self._clock() + seconds)

    async def acquire(self, chat_id: int) -> None:
        """Возвращается, когда можно отправлять в `chat_id`."""
        chat_wait = self._reserve_chat(chat_id)
        if chat_wait > 0:
            await self._sleep(chat_wait)
        global_wait = self._reserve_global()
        if global_wait > 0:
            await self._sleep(global_wait)

    def _reserve_chat(self, chat_id: int) -> float:
        now = self._clock()
        self._calls += 1
        if self._calls % PRUNE_EVERY == 0:
            self._chat_next = {c: t for c, t in self._chat_next.items() if t > now}
        slot = max(now, self._chat_next.get(chat_id, 0.0))
        self._chat_next[chat_id] = slot + self._chat_interval
        return slot - now

    def _reserve_global(self) -> float:
        now = self._clock()
        slot = max(now, self._global_next, self._paused_until)
        self._global_next = slot + self._global_interval
        return slot - now
