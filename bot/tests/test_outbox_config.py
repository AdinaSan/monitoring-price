"""Настройки outbox и новый метод клиента бэкенда."""

import httpx
import pytest
from conftest import make_settings

from app.clients import BackendClient
from app.config.outbox import OutboxSettings


def test_defaults_match_contract() -> None:
    s = OutboxSettings(_env_file=None)
    assert s.bot_outbox_stream == "pm:bot:outbox"
    assert s.bot_outbox_dead_stream == "pm:bot:outbox:dead"
    assert s.bot_outbox_group == "bot"
    assert s.bot_outbox_max_attempts == 5
    assert s.telegram_global_rate_per_second == 30
    assert s.telegram_chat_interval_seconds == 1
    assert s.bot_outbox_consumer


def test_socket_timeout_outlasts_blocking_read() -> None:
    s = OutboxSettings(_env_file=None, bot_outbox_block_ms=5000)
    assert s.bot_outbox_socket_timeout_seconds > s.bot_outbox_block_ms / 1000
    assert s.bot_outbox_socket_timeout_seconds == 15.0


def test_reads_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("BOT_OUTBOX_STREAM", "custom:stream")
    monkeypatch.setenv("BOT_OUTBOX_CONSUMER", "bot-7")
    s = OutboxSettings(_env_file=None)
    assert (s.bot_outbox_stream, s.bot_outbox_consumer) == ("custom:stream", "bot-7")


def test_settings_include_outbox_and_display_defaults() -> None:
    s = make_settings()
    assert s.outbox.bot_outbox_enabled
    assert s.display_timezone == "Asia/Tashkent"
    assert s.mini_app_direct_link is None


async def test_mark_blocked_posts_with_service_token() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(204)

    async with BackendClient(
        "http://backend/api/v1",
        "svc",
        timeout=1,
        max_retries=0,
        retry_backoff=0,
        transport=httpx.MockTransport(handler),
    ) as client:
        await client.mark_blocked(555)

    assert seen[0].method == "POST"
    assert seen[0].url.path == "/api/v1/internal/bot/users/555/blocked"
    assert seen[0].headers["X-Internal-Token"] == "svc"


async def test_mark_unblocked_deletes_with_service_token() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(204)

    async with BackendClient(
        "http://backend/api/v1",
        "svc",
        timeout=1,
        max_retries=0,
        retry_backoff=0,
        transport=httpx.MockTransport(handler),
    ) as client:
        await client.mark_unblocked(555)

    assert seen[0].method == "DELETE"
    assert seen[0].url.path == "/api/v1/internal/bot/users/555/blocked"
