"""Текст и кнопка «Новое задание» (шаблон `new_task`): языки, склонения, списки, deep link."""

import asyncio
from datetime import UTC, datetime
from typing import Any
from zoneinfo import ZoneInfo

import pytest
from aiogram.types import InlineKeyboardMarkup

from app.config.constants import Language
from app.i18n import get_translator
from app.i18n.formatting import PluralForm, plural_form
from app.keyboards.open_tasks import MiniAppLink, deep_link, web_app_url
from app.services.outbox.handlers.task_assigned import TaskAssignedHandler, TaskAssignedPayload
from app.services.outbox.models import OutboxEvent
from app.services.templates import TemplateStore
from app.services.templates.defaults import builtin_templates

MINI_APP = "https://app.example.com/"
DIRECT = "https://t.me/korzinka_bot/app"


async def _fetch() -> Any:
    return builtin_templates()


def payload(stores: int) -> TaskAssignedPayload:
    return TaskAssignedPayload.model_validate(
        {
            "wave_number": "2026-W51",
            "basket_name": "KVI",
            "deadline": "2027-01-14T00:00:00+05:00",
            "tasks": [{"task_id": f"t{i}", "store_name": f"Маркет {i}"} for i in range(stores)],
        }
    )


def handler(direct: str | None = None, max_listed: int = 10) -> TaskAssignedHandler:
    store = TemplateStore(_fetch, ttl_seconds=300, retry_seconds=30)
    return TaskAssignedHandler(
        store,
        link=MiniAppLink(mini_app_url=MINI_APP, direct_link=direct),
        max_listed=max_listed,
        tz=ZoneInfo("Asia/Tashkent"),
    )


def button(markup: InlineKeyboardMarkup | None) -> Any:
    assert markup is not None
    return markup.inline_keyboard[0][0]


def render(n: int, language: Language = Language.RU, **kwargs: Any) -> Any:
    """Сообщение «Новое задание» на `n` маркетов; шаблоны — встроенные."""
    event = OutboxEvent(
        id="e1",
        type="task.assigned",
        telegram_id=1,
        language=language,
        payload=payload(n).model_dump(mode="json"),
        created_at=datetime.now(UTC),
    )
    return asyncio.run(handler(**kwargs).build(event, get_translator(language)))


def test_single_task_ru() -> None:
    msg = render(1)
    assert (
        msg.text == "Новое задание на волну 51:\nМаркет 0 — KVI\nСобрать до 14 января 2027, 00:00"
    )
    assert button(msg.reply_markup).text == "Открыть задания"


def test_single_task_en_and_uz() -> None:
    en = render(1, Language.EN)
    assert en.text == "New task for wave 51:\nМаркет 0 — KVI\nCollect by January 14, 2027, 00:00"
    assert button(en.reply_markup).text == "Open tasks"
    uz = render(1, Language.UZ)
    assert uz.text.startswith("51-davr uchun yangi topshiriq:\n")
    assert uz.text.endswith(" gacha yigʻish kerak")
    assert button(uz.reply_markup).text == "Topshiriqlarni ochish"


def test_multi_task_lists_all_when_short() -> None:
    msg = render(3)
    assert "Маркет 0 — KVI\nМаркет 1 — KVI\nМаркет 2 — KVI\nСобрать до" in msg.text
    assert "и ещё" not in msg.text


@pytest.mark.parametrize(
    ("language", "extra", "expected"),
    [
        (Language.RU, 1, "\nи ещё 1 маркет"),
        (Language.RU, 2, "\nи ещё 2 маркета"),
        (Language.RU, 5, "\nи ещё 5 маркетов"),
        (Language.RU, 11, "\nи ещё 11 маркетов"),
        (Language.RU, 21, "\nи ещё 21 маркет"),
        (Language.EN, 1, "\nand 1 more store"),
        (Language.EN, 7, "\nand 7 more stores"),
        (Language.UZ, 4, "\nva yana 4 ta doʻkon"),
    ],
)
def test_long_list_is_truncated_with_plural(language: Language, extra: int, expected: str) -> None:
    msg = render(2 + extra, language, max_listed=2)
    assert "Маркет 1 — KVI" in msg.text
    assert "Маркет 2" not in msg.text
    assert (
        expected + "\nСобрать до" in msg.text if language is Language.RU else expected in msg.text
    )


def test_deep_link_single_task_direct() -> None:
    assert button(render(1, direct=DIRECT).reply_markup).url == f"{DIRECT}?startapp=task_t0"


def test_deep_link_list_for_several_tasks() -> None:
    assert button(render(3, direct=DIRECT).reply_markup).url == DIRECT


def test_web_app_fallback_has_startapp_query() -> None:
    assert button(render(1).reply_markup).web_app.url == f"{MINI_APP}?startapp=task_t0"
    assert button(render(2).reply_markup).web_app.url == MINI_APP


def test_link_helpers() -> None:
    assert deep_link("https://t.me/b/app/", "task_1") == "https://t.me/b/app?startapp=task_1"
    assert (
        web_app_url("https://a.example/x?v=1", "task_1")
        == "https://a.example/x?v=1&startapp=task_1"
    )


@pytest.mark.parametrize(
    ("n", "form"),
    [(1, PluralForm.ONE), (3, PluralForm.FEW), (12, PluralForm.MANY), (22, PluralForm.FEW)],
)
def test_russian_plural_forms(n: int, form: PluralForm) -> None:
    assert plural_form(Language.RU, n) is form


def test_task_id_with_unsafe_chars_is_rejected() -> None:
    with pytest.raises(ValueError, match="task_id"):
        TaskAssignedPayload.model_validate(
            {
                "wave_number": "1",
                "basket_name": "b",
                "deadline": "2027-01-14T00:00:00+05:00",
                "tasks": [{"task_id": "a b&c", "store_name": "s"}],
            }
        )
