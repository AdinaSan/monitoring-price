"""Обработка записей outbox: доставка, дедупликация, повторы, dead-letter, блокировка."""

import pytest
from aiogram.exceptions import (
    TelegramBadRequest,
    TelegramForbiddenError,
    TelegramNetworkError,
    TelegramRetryAfter,
)
from outbox_support import CHAT_ID, SEND_METHOD, Harness, add_event, outbox_settings

from app.clients import BackendApiError, BackendUnavailableError
from app.clients.errors import ErrorBody

BLOCKED = TelegramForbiddenError(SEND_METHOD, "Forbidden: bot was blocked by the user")


async def test_delivers_and_acks() -> None:
    h = Harness()
    entry = await h.enqueue_and_read()
    await h.processor.process(entry)

    h.bot.send_message.assert_awaited_once()
    args = h.bot.send_message.await_args
    assert args is not None
    assert args.args[0] == CHAT_ID
    assert "Новое задание на волну 51:" in args.args[1]
    assert await h.pending() == 0
    assert await h.store.is_done("e1")
    assert await h.dead() == []


async def test_duplicate_id_is_not_sent_twice() -> None:
    h = Harness()
    await h.processor.process(await h.enqueue_and_read(event_id="dup"))
    second = await h.enqueue_and_read(event_id="dup")
    await h.processor.process(second)

    assert h.bot.send_message.await_count == 1
    assert await h.pending() == 0


async def test_retries_then_succeeds_without_dead_letter() -> None:
    h = Harness()
    h.bot.send_message.side_effect = [
        TelegramNetworkError(SEND_METHOD, "timeout"),
        TelegramNetworkError(SEND_METHOD, "timeout"),
        None,
    ]
    await h.processor.process(await h.enqueue_and_read())

    assert h.bot.send_message.await_count == 3
    assert await h.store.attempts("e1") == 2
    assert await h.dead() == []
    assert await h.pending() == 0


async def test_dead_letter_after_max_attempts() -> None:
    h = Harness()
    h.bot.send_message.side_effect = TelegramNetworkError(SEND_METHOD, "boom")
    await h.processor.process(await h.enqueue_and_read())

    assert h.bot.send_message.await_count == h.cfg.bot_outbox_max_attempts
    dead = await h.dead()
    assert len(dead) == 1
    assert dead[0]["reason"] == "max_attempts"
    assert dead[0]["attempts"] == str(h.cfg.bot_outbox_max_attempts)
    assert dead[0]["id"] == "e1"
    assert "boom" in dead[0]["error"]
    assert await h.pending() == 0
    assert not await h.store.is_done("e1")


async def test_attempts_survive_between_deliveries() -> None:
    """Попытки хранятся в Redis: после «падения» реплики счёт продолжается."""
    h = Harness(outbox_settings(bot_outbox_max_attempts=3))
    h.bot.send_message.side_effect = TelegramNetworkError(SEND_METHOD, "boom")
    entry = await h.enqueue_and_read()
    await h.store.add_attempt("e1")
    await h.store.add_attempt("e1")
    await h.processor.process(entry)

    assert h.bot.send_message.await_count == 1
    assert (await h.dead())[0]["reason"] == "max_attempts"


async def test_retry_after_is_not_counted_as_attempt() -> None:
    h = Harness()
    h.bot.send_message.side_effect = [TelegramRetryAfter(SEND_METHOD, "Too Many Requests", 3), None]
    await h.processor.process(await h.enqueue_and_read())

    assert h.bot.send_message.await_count == 2
    assert await h.store.attempts("e1") == 0
    assert await h.store.is_done("e1")
    assert h.now >= 3  # отправитель выждал retry_after


async def test_blocked_user_reports_to_backend_and_acks_without_retry() -> None:
    h = Harness()
    h.bot.send_message.side_effect = BLOCKED
    await h.processor.process(await h.enqueue_and_read())

    h.backend.mark_blocked.assert_awaited_once_with(CHAT_ID)
    assert h.bot.send_message.await_count == 1
    assert await h.pending() == 0
    assert await h.dead() == []


async def test_blocked_unknown_user_on_backend_is_ok() -> None:
    h = Harness()
    h.bot.send_message.side_effect = BLOCKED
    h.backend.mark_blocked.side_effect = BackendApiError(404, ErrorBody(code="not_found"))
    await h.processor.process(await h.enqueue_and_read())

    assert await h.pending() == 0
    assert await h.dead() == []


async def test_blocked_backend_down_is_retried() -> None:
    h = Harness()
    h.bot.send_message.side_effect = BLOCKED
    h.backend.mark_blocked.side_effect = [BackendUnavailableError("down"), None]
    await h.processor.process(await h.enqueue_and_read())

    assert h.backend.mark_blocked.await_count == 2
    assert await h.pending() == 0
    assert await h.dead() == []


async def test_other_forbidden_goes_to_dead_letter() -> None:
    h = Harness()
    h.bot.send_message.side_effect = TelegramForbiddenError(
        SEND_METHOD, "Forbidden: user is deactivated"
    )
    await h.processor.process(await h.enqueue_and_read())

    h.backend.mark_blocked.assert_not_awaited()
    assert (await h.dead())[0]["reason"] == "telegram_forbidden"
    assert await h.pending() == 0


async def test_bad_request_goes_to_dead_letter_without_retry() -> None:
    h = Harness()
    h.bot.send_message.side_effect = TelegramBadRequest(SEND_METHOD, "Bad Request: chat not found")
    await h.processor.process(await h.enqueue_and_read())

    assert h.bot.send_message.await_count == 1
    dead = await h.dead()
    assert dead[0]["reason"] == "telegram_bad_request"
    assert "chat not found" in dead[0]["error"]
    assert await h.pending() == 0


@pytest.mark.parametrize(
    "overrides",
    [{"language": "de"}, {"telegram_id": 0}, {"event_id": ""}],
)
async def test_invalid_message_goes_to_dead_letter(overrides: dict[str, object]) -> None:
    h = Harness()
    entry = await h.enqueue_and_read(**overrides)
    await h.processor.process(entry)

    assert (await h.dead())[0]["reason"] == "invalid_message"
    h.bot.send_message.assert_not_awaited()
    assert await h.pending() == 0


async def test_missing_fields_go_to_dead_letter() -> None:
    h = Harness()
    await h.store.ensure_group()
    await h.redis.xadd(h.cfg.bot_outbox_stream, {"id": "x", "type": "task.assigned"})
    await h.processor.process((await h.store.read_new(1))[0])

    assert (await h.dead())[0]["reason"] == "invalid_message"


async def test_unknown_type_goes_to_dead_letter() -> None:
    h = Harness()
    await h.processor.process(await h.enqueue_and_read(type_="rows.returned"))

    dead = await h.dead()
    assert dead[0]["reason"] == "unknown_type"
    assert dead[0]["error"] == "rows.returned"
    h.bot.send_message.assert_not_awaited()
    assert await h.pending() == 0


async def test_invalid_payload_goes_to_dead_letter() -> None:
    h = Harness()
    await h.processor.process(await h.enqueue_and_read(payload={"wave_number": "1"}))

    assert (await h.dead())[0]["reason"] == "invalid_payload"
    assert await h.pending() == 0


async def test_stop_during_backoff_leaves_entry_pending() -> None:
    h = Harness(outbox_settings(bot_outbox_retry_delay_seconds=30))
    h.bot.send_message.side_effect = TelegramNetworkError(SEND_METHOD, "boom")
    h.stop.set()
    await h.processor.process(await h.enqueue_and_read())

    assert h.bot.send_message.await_count == 1
    assert await h.pending() == 1
    assert await h.dead() == []


async def test_add_event_helper_roundtrip() -> None:
    h = Harness()
    await h.store.ensure_group()
    await add_event(h.redis, h.cfg.bot_outbox_stream, event_id="z")
    assert len(await h.store.read_new(5)) == 1
