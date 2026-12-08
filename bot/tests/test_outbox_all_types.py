"""Все типы outbox: текст на RU/UZ/EN и путь доставки (отправлено, «бот заблокирован», повторы)."""

from typing import Any

import pytest
from aiogram.exceptions import TelegramForbiddenError, TelegramNetworkError
from outbox_support import CHAT_ID, SEND_METHOD, TASK_ID, Harness

from app.config.constants import Language
from app.i18n import Msg, get_translator
from app.services.outbox.models import OutboxType

PAYLOADS: dict[OutboxType, dict[str, Any]] = {
    OutboxType.TASK_ASSIGNED: {
        "wave_number": "2026-W51",
        "basket_name": "KVI",
        "deadline": "2027-01-14T00:00:00+05:00",
        "tasks": [{"task_id": TASK_ID, "store_name": "Чиланзар"}],
    },
    OutboxType.LOCK_REMINDER: {
        "task_id": TASK_ID,
        "store_name": "Чиланзар",
        "expires_at": "2099-01-01T00:00:00+00:00",
    },
    OutboxType.ROWS_RETURNED: {
        "task_id": TASK_ID,
        "store_name": "Чиланзар",
        "count": 1,
        "rows": [{"row_id": "r1", "sku_name": "Молоко", "reason": "photo", "comment": None}],
    },
    OutboxType.COLLECTION_SUMMARY: {
        "task_id": TASK_ID,
        "store_name": "Чиланзар",
        "done": 9,
        "total": 10,
        "photos": 3,
        "warnings": 1,
    },
    OutboxType.THANKS_DIGEST: {"date": "2026-12-07", "accepted": 12, "thanks": 3},
    OutboxType.OPERATOR_UNLINKED: {},
}
LANGUAGES = list(Language)


def test_every_outbox_type_is_covered_here() -> None:
    assert set(PAYLOADS) == set(OutboxType)


async def sent_text(h: Harness) -> str:
    sent = h.bot.send_message.await_args
    assert sent is not None
    return str(sent.args[1])


@pytest.mark.parametrize("language", LANGUAGES)
@pytest.mark.parametrize("type_", list(OutboxType), ids=lambda t: t.value)
async def test_each_type_is_delivered_in_each_language(
    type_: OutboxType, language: Language
) -> None:
    h = Harness()
    await h.processor.process(
        await h.enqueue_and_read(type_=type_.value, language=language, payload=PAYLOADS[type_])
    )
    h.bot.send_message.assert_awaited_once()
    text = await sent_text(h)
    assert text.strip()
    assert "{" not in text, "не подставлена переменная шаблона"
    assert await h.pending() == 0
    assert await h.dead() == []


@pytest.mark.parametrize("type_", list(OutboxType), ids=lambda t: t.value)
async def test_texts_differ_between_languages(type_: OutboxType) -> None:
    texts: set[str] = set()
    for language in LANGUAGES:
        h = Harness()
        await h.processor.process(
            await h.enqueue_and_read(type_=type_.value, language=language, payload=PAYLOADS[type_])
        )
        texts.add(await sent_text(h))
    assert len(texts) == len(LANGUAGES)


@pytest.mark.parametrize("type_", list(OutboxType), ids=lambda t: t.value)
async def test_blocked_bot_is_reported_to_backend_for_every_type(type_: OutboxType) -> None:
    h = Harness()
    h.bot.send_message.side_effect = TelegramForbiddenError(
        SEND_METHOD, "Forbidden: bot was blocked by the user"
    )
    await h.processor.process(await h.enqueue_and_read(type_=type_.value, payload=PAYLOADS[type_]))
    h.backend.mark_blocked.assert_awaited_once_with(CHAT_ID)
    assert await h.pending() == 0
    assert await h.dead() == []


@pytest.mark.parametrize("type_", list(OutboxType), ids=lambda t: t.value)
async def test_telegram_outage_retries_then_dead_letters_for_every_type(type_: OutboxType) -> None:
    h = Harness()
    h.bot.send_message.side_effect = TelegramNetworkError(SEND_METHOD, "down")
    await h.processor.process(await h.enqueue_and_read(type_=type_.value, payload=PAYLOADS[type_]))
    assert h.bot.send_message.await_count == h.cfg.bot_outbox_max_attempts
    dead = await h.dead()
    assert [d["reason"] for d in dead] == ["max_attempts"]
    assert dead[0]["type"] == type_.value
    assert await h.pending() == 0


async def test_unlinked_notice_text_has_no_button_and_matches_catalog() -> None:
    for language in LANGUAGES:
        h = Harness()
        await h.processor.process(
            await h.enqueue_and_read(
                type_=OutboxType.OPERATOR_UNLINKED.value, language=language, payload={}
            )
        )
        assert await sent_text(h) == get_translator(language)(Msg.UNLINKED_NOTICE)
        sent = h.bot.send_message.await_args
        assert sent is not None
        assert sent.kwargs.get("reply_markup") is None


async def test_unknown_event_type_stays_safe() -> None:
    h = Harness()
    await h.processor.process(await h.enqueue_and_read(type_="operator.restored", payload={}))
    h.bot.send_message.assert_not_awaited()
    assert [d["reason"] for d in await h.dead()] == ["unknown_type"]
    assert await h.pending() == 0
