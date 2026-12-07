import asyncio

import httpx
import pytest

from app.clients import BackendClient, BackendUnavailableError
from app.config.constants import INTERNAL_TOKEN_HEADER
from app.services.heartbeat import HeartbeatRunner

INTERVAL = 0.01


class CountingSender:
    def __init__(self, fail_first: int = 0) -> None:
        self.calls = 0
        self._fail_first = fail_first

    async def send_heartbeat(self) -> None:
        self.calls += 1
        if self.calls <= self._fail_first:
            raise BackendUnavailableError("down")


async def test_client_posts_heartbeat_with_token() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(204)

    client = BackendClient(
        "http://backend/api/v1/",
        "secret-token",
        timeout=1,
        max_retries=0,
        retry_backoff=0,
        transport=httpx.MockTransport(handler),
    )
    async with client:
        await client.send_heartbeat()
    assert seen[0].method == "POST"
    assert str(seen[0].url) == "http://backend/api/v1/internal/bot/heartbeat"
    assert seen[0].headers[INTERNAL_TOKEN_HEADER] == "secret-token"


async def test_runner_beats_immediately_and_repeats() -> None:
    sender = CountingSender()
    runner = HeartbeatRunner(sender, INTERVAL)
    runner.start()
    await asyncio.sleep(INTERVAL * 8)
    await runner.stop()
    assert sender.calls >= 2


async def test_failures_are_logged_and_do_not_stop_the_loop() -> None:
    sender = CountingSender(fail_first=2)
    runner = HeartbeatRunner(sender, INTERVAL)
    runner.start()
    await asyncio.sleep(INTERVAL * 10)
    await runner.stop()
    assert sender.calls > 2


async def test_stop_halts_further_beats() -> None:
    sender = CountingSender()
    runner = HeartbeatRunner(sender, INTERVAL)
    runner.start()
    await asyncio.sleep(INTERVAL * 3)
    await runner.stop()
    calls = sender.calls
    await asyncio.sleep(INTERVAL * 5)
    assert sender.calls == calls


async def test_stop_without_start_is_safe() -> None:
    await HeartbeatRunner(CountingSender(), INTERVAL).stop()


def test_interval_must_be_positive(monkeypatch: pytest.MonkeyPatch) -> None:
    from pydantic import ValidationError

    from app.config import Settings

    monkeypatch.setenv("BOT_TOKEN", "1:abc")
    monkeypatch.setenv("BACKEND_API_URL", "http://b/api/v1")
    monkeypatch.setenv("BACKEND_SERVICE_TOKEN", "t")
    monkeypatch.setenv("MINI_APP_URL", "https://app.example.com/")
    monkeypatch.setenv("BOT_HEARTBEAT_INTERVAL_SECONDS", "0")
    with pytest.raises(ValidationError):
        Settings(_env_file=None)  # type: ignore[call-arg]
