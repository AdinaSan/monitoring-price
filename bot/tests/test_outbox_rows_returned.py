"""`rows.returned` (BOT-4.02): что исправить, склонение, кнопка в маркет, лимит списка."""

from datetime import UTC, datetime
from typing import Any

import pytest
from outbox_support import TASK_ID

from app.config.constants import Language
from app.i18n import get_translator
from app.keyboards.open_tasks import MiniAppLink
from app.services.outbox.handlers.rows_returned import RowsReturnedHandler
from app.services.outbox.models import DeadReason, OutboxEvent, PermanentDeliveryError
from app.services.templates import TemplatesResponse, TemplateStore
from app.services.templates.defaults import builtin_templates

NOW = datetime(2026, 12, 16, 9, 0, tzinfo=UTC)
MINI_APP = "https://app.example.com/"
MAX_LISTED = 2


def row(sku: str, reason: str, comment: str | None = None) -> dict[str, Any]:
    return {"row_id": f"r-{sku}", "sku_name": sku, "reason": reason, "comment": comment}


def payload(rows: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "task_id": TASK_ID,
        "store_name": "Makro Чиланзар",
        "count": len(rows),
        "rows": rows,
    }


def event(data: dict[str, Any], language: Language = Language.RU) -> OutboxEvent:
    return OutboxEvent(
        id="e1",
        type="rows.returned",
        telegram_id=1,
        language=language,
        payload=data,
        created_at=NOW,
    )


async def _builtin() -> TemplatesResponse:
    return builtin_templates()


def handler() -> RowsReturnedHandler:
    return RowsReturnedHandler(
        TemplateStore(_builtin, ttl_seconds=300, retry_seconds=30),
        link=MiniAppLink(MINI_APP, None),
        max_listed=MAX_LISTED,
    )


async def test_ru_text_with_reasons_and_button_to_the_market() -> None:
    msg = await handler().build(
        event(payload([row("Молоко 1 л", "price", "На ценнике 14 900"), row("Кефир", "photo")])),
        get_translator(Language.RU),
    )
    assert msg is not None
    assert msg.text == (
        "Вернули на доработку 2 строки в «Makro Чиланзар».\n"
        "• Молоко 1 л — уточнить цену: На ценнике 14 900\n"
        "• Кефир — переснять фото"
    )
    assert msg.reply_markup is not None
    button = msg.reply_markup.inline_keyboard[0][0]
    assert button.text == "Открыть"
    assert button.web_app is not None
    assert button.web_app.url == f"{MINI_APP}?startapp=task_{TASK_ID}"


async def test_long_list_is_cut_with_a_counted_tail() -> None:
    rows = [row(f"SKU {n}", "analog") for n in range(5)]
    msg = await handler().build(event(payload(rows)), get_translator(Language.RU))
    assert msg is not None
    assert msg.text.endswith("• SKU 1 — уточнить аналог\n…и ещё 3 строки")


@pytest.mark.parametrize(
    ("language", "expected"),
    [
        (
            Language.UZ,
            "«Makro Чиланзар»da 1 ta qator qayta ishlashga qaytarildi.\n• Non — boshqa: Narx yoʻq",
        ),
        (Language.EN, "1 row in “Makro Чиланзар” returned for rework.\n• Non — other: Narx yoʻq"),
    ],
)
async def test_other_languages(language: Language, expected: str) -> None:
    msg = await handler().build(
        event(payload([row("Non", "other", "Narx yoʻq")]), language), get_translator(language)
    )
    assert msg is not None
    assert msg.text == expected


async def test_unknown_reason_is_a_permanent_error() -> None:
    with pytest.raises(PermanentDeliveryError) as exc:
        await handler().build(event(payload([row("Non", "mood")])), get_translator(Language.RU))
    assert exc.value.reason is DeadReason.INVALID_PAYLOAD
