"""`thanks.digest` (BOT-4.04): итог дня в форме языка, без кнопки."""

from datetime import UTC, datetime
from typing import Any

import pytest

from app.config.constants import Language
from app.i18n import get_translator
from app.services.outbox.handlers.thanks_digest import ThanksDigestHandler
from app.services.outbox.models import OutboxEvent
from app.services.templates import TemplatesResponse, TemplateStore
from app.services.templates.defaults import builtin_templates

NOW = datetime(2026, 12, 7, 14, 0, tzinfo=UTC)


async def _builtin() -> TemplatesResponse:
    return builtin_templates()


def handler() -> ThanksDigestHandler:
    return ThanksDigestHandler(TemplateStore(_builtin, ttl_seconds=300, retry_seconds=30))


def event(payload: dict[str, Any], language: Language) -> OutboxEvent:
    return OutboxEvent(
        id="e-thanks",
        type="thanks.digest",
        telegram_id=1,
        language=language,
        payload=payload,
        created_at=NOW,
    )


@pytest.mark.parametrize(
    ("language", "expected"),
    [
        (Language.RU, "Сегодня офис принял 12 строк и сказал спасибо 3 раза. Хорошего вечера!"),
        (
            Language.UZ,
            "Bugun ofis 12 ta qatoringizni qabul qildi va 3 marta rahmat aytdi. Xayrli keç!",
        ),
        (
            Language.EN,
            "Today the office accepted 12 rows of yours and said thanks 3 times. "
            "Have a good evening!",
        ),
    ],
)
async def test_digest_text_in_each_language(language: Language, expected: str) -> None:
    msg = await handler().build(
        event({"date": "2026-12-07", "accepted": 12, "thanks": 3}, language),
        get_translator(language),
    )
    assert msg is not None
    assert msg.text == expected
    assert msg.reply_markup is None


async def test_one_thanks_and_one_row_use_singular_forms() -> None:
    msg = await handler().build(
        event({"date": "2026-12-07", "accepted": 1, "thanks": 1}, Language.RU),
        get_translator(Language.RU),
    )
    assert msg is not None
    assert msg.text == "Сегодня офис принял 1 строку и сказал спасибо 1 раз. Хорошего вечера!"
