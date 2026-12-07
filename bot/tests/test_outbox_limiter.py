"""Ограничитель скорости: интервал на чат и общий поток."""

import pytest

from app.services.outbox.limiter import RateLimiter


class Clock:
    def __init__(self) -> None:
        self.now = 100.0
        self.sleeps: list[float] = []

    def time(self) -> float:
        return self.now

    async def sleep(self, seconds: float) -> None:
        self.sleeps.append(seconds)
        self.now += seconds


def make(global_rate: float = 30, chat_interval: float = 1.0) -> tuple[RateLimiter, Clock]:
    clock = Clock()
    return RateLimiter(global_rate, chat_interval, clock=clock.time, sleep=clock.sleep), clock


async def test_same_chat_waits_chat_interval() -> None:
    limiter, clock = make()
    await limiter.acquire(1)
    start = clock.now
    await limiter.acquire(1)
    await limiter.acquire(1)

    assert clock.now - start == pytest.approx(2.0, abs=0.1)


async def test_different_chats_do_not_wait_for_each_other_beyond_global_rate() -> None:
    limiter, clock = make()
    start = clock.now
    for chat in range(30):
        await limiter.acquire(chat)

    assert clock.now - start < 1.0


async def test_global_rate_spaces_messages() -> None:
    limiter, clock = make(global_rate=10)
    start = clock.now
    for chat in range(11):
        await limiter.acquire(chat)

    assert clock.now - start == pytest.approx(1.0, abs=0.05)


async def test_pause_delays_everyone() -> None:
    limiter, clock = make()
    limiter.pause(5)
    await limiter.acquire(42)

    assert clock.now >= 105.0
