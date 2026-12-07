"""`lock.reminder` и `collection.summary`: текст, кнопка, выключенный шаблон, сквозь процессор."""

from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from outbox_support import TASK_ID, Harness

from app.config.constants import Language
from app.i18n import get_translator
from app.keyboards.open_tasks import MiniAppLink
from app.services.outbox.handlers.collection_summary import CollectionSummaryHandler
from app.services.outbox.handlers.lock_reminder import LockReminderHandler
from app.services.outbox.models import DeadReason, OutboxEvent, PermanentDeliveryError
from app.services.templates import TemplatesResponse, TemplateStore
from app.services.templates.defaults import builtin_templates

NOW = datetime(2026, 12, 7, 12, 0, tzinfo=UTC)
MINI_APP = "https://app.example.com/"
SUMMARY = {
    "task_id": TASK_ID,
    "store_name": "Makro Чиланзар",
    "done": 96,
    "total": 100,
    "photos": 14,
    "warnings": 2,
}


def reminder_payload(minutes_left: float = 15) -> dict[str, Any]:
    return {
        "task_id": TASK_ID,
        "store_name": "Makro Чиланзар",
        "expires_at": (NOW + timedelta(minutes=minutes_left)).isoformat(),
    }


def event(type_: str, payload: dict[str, Any], language: Language = Language.RU) -> OutboxEvent:
    return OutboxEvent(
        id="e1",
        type=type_,
        telegram_id=1,
        language=language,
        payload=payload,
        created_at=NOW,
    )


async def _builtin() -> TemplatesResponse:
    return builtin_templates()


def store() -> TemplateStore:
    return TemplateStore(_builtin, ttl_seconds=300, retry_seconds=30)


def reminder_handler(direct: str | None = None) -> LockReminderHandler:
    return LockReminderHandler(
        store(),
        link=MiniAppLink(MINI_APP, direct),
        lock_timeout_minutes=180,
        clock=lambda: NOW,
    )


async def test_lock_reminder_ru_text_and_button() -> None:
    msg = await reminder_handler().build(
        event("lock.reminder", reminder_payload()), get_translator(Language.RU)
    )
    assert msg is not None
    assert msg.text == (
        "Через 15 минут «Makro Чиланзар» освободится — не было активности почти 3 часа. "
        "Продолжите, чтобы оставить маркет за собой."
    )
    assert msg.reply_markup is not None
    button = msg.reply_markup.inline_keyboard[0][0]
    assert button.text == "Продолжить сбор"
    assert button.web_app is not None
    assert button.web_app.url == f"{MINI_APP}?startapp=task_{TASK_ID}"


async def test_lock_reminder_direct_link_opens_the_market() -> None:
    direct = "https://t.me/korzinka_bot/app"
    msg = await reminder_handler(direct).build(
        event("lock.reminder", reminder_payload()), get_translator(Language.RU)
    )
    assert msg is not None
    assert msg.reply_markup is not None
    assert msg.reply_markup.inline_keyboard[0][0].url == f"{direct}?startapp=task_{TASK_ID}"


@pytest.mark.parametrize(
    ("language", "minutes_left", "expected"),
    [
        (
            Language.EN,
            15,
            "In 15 minutes “Makro Чиланзар” will be released — no activity for almost 3 hours.",
        ),
        (
            Language.EN,
            1,
            "In 1 minute “Makro Чиланзар” will be released — no activity for almost 3 hours.",
        ),
        (
            Language.UZ,
            15,
            "15 daqiqadan keyin «Makro Чиланзар» boʻshaydi — deyarli 3 soat faollik boʻlmadi.",
        ),
        (
            Language.RU,
            2,
            "Через 2 минуты «Makro Чиланзар» освободится — не было активности почти 3 часа.",
        ),
    ],
)
async def test_lock_reminder_plural_forms(
    language: Language, minutes_left: int, expected: str
) -> None:
    msg = await reminder_handler().build(
        event("lock.reminder", reminder_payload(minutes_left), language), get_translator(language)
    )
    assert msg is not None
    assert msg.text.startswith(expected)


async def test_lock_reminder_rounds_seconds_up_and_clamps_past_expiry() -> None:
    t = get_translator(Language.RU)
    soon = await reminder_handler().build(event("lock.reminder", reminder_payload(14.1)), t)
    assert soon is not None
    assert soon.text.startswith("Через 15 минут")
    late = await reminder_handler().build(event("lock.reminder", reminder_payload(-5)), t)
    assert late is not None
    assert late.text.startswith("Через 0 минут")


async def test_summary_text_without_button() -> None:
    handler = CollectionSummaryHandler(store())
    ru = await handler.build(event("collection.summary", SUMMARY), get_translator(Language.RU))
    assert ru is not None
    assert ru.text == "Готово: 96 из 100, фото 14, предупреждений 2. Маркет освобождён."
    assert ru.reply_markup is None
    en = await handler.build(
        event("collection.summary", SUMMARY, Language.EN), get_translator(Language.EN)
    )
    assert en is not None
    assert en.text == "Done: 96 of 100, 14 photos, 2 warnings. Store released."


async def test_invalid_payload_is_permanent_error() -> None:
    handler = CollectionSummaryHandler(store())
    with pytest.raises(PermanentDeliveryError) as exc:
        await handler.build(
            event("collection.summary", {"task_id": "x"}), get_translator(Language.RU)
        )
    assert exc.value.reason is DeadReason.INVALID_PAYLOAD


def with_disabled(h: Harness, template_event: str) -> None:
    items = [
        item.model_copy(update={"is_enabled": False}) if item.event == template_event else item
        for item in builtin_templates().items
    ]
    h.templates_response = TemplatesResponse(version="v-disabled", items=items)


@pytest.mark.parametrize(
    ("type_", "payload", "template_event"),
    [
        ("lock.reminder", reminder_payload(), "lock_expiry_reminder"),
        ("collection.summary", SUMMARY, "collection_summary"),
        (
            "task.assigned",
            {
                "wave_number": "2026-W51",
                "basket_name": "KVI",
                "deadline": "2027-01-14T00:00:00+05:00",
                "tasks": [{"task_id": TASK_ID, "store_name": "Чиланзар"}],
            },
            "new_task",
        ),
    ],
)
async def test_disabled_template_is_acknowledged_and_not_sent(
    type_: str, payload: dict[str, Any], template_event: str
) -> None:
    h = Harness()
    with_disabled(h, template_event)
    await h.processor.process(await h.enqueue_and_read(type_=type_, payload=payload))

    h.bot.send_message.assert_not_awaited()
    assert await h.pending() == 0
    assert await h.dead() == []


@pytest.mark.parametrize(
    ("type_", "payload", "fragment", "has_button"),
    [
        ("lock.reminder", reminder_payload(), "освободится", True),
        ("collection.summary", SUMMARY, "Готово: 96 из 100", False),
    ],
)
async def test_processor_delivers_new_types(
    type_: str, payload: dict[str, Any], fragment: str, has_button: bool
) -> None:
    h = Harness()
    await h.processor.process(await h.enqueue_and_read(type_=type_, payload=payload))

    h.bot.send_message.assert_awaited_once()
    sent = h.bot.send_message.await_args
    assert sent is not None
    assert fragment in sent.args[1]
    assert (sent.kwargs.get("reply_markup") is not None) is has_button
    assert await h.pending() == 0
