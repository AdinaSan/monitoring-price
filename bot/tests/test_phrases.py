"""Числа с существительными (RU/UZ/EN) и длительности для текстов уведомлений."""

from datetime import datetime
from zoneinfo import ZoneInfo

import pytest

from app.config.constants import Language
from app.i18n import get_translator
from app.i18n.formatting import format_datetime
from app.i18n.phrases import Unit, count_phrase, duration_phrase

RU_ROWS = [
    (1, "1 строка"),
    (2, "2 строки"),
    (5, "5 строк"),
    (11, "11 строк"),
    (21, "21 строка"),
    (22, "22 строки"),
    (25, "25 строк"),
    (0, "0 строк"),
    (111, "111 строк"),
    (112, "112 строк"),
]


@pytest.mark.parametrize(("n", "expected"), RU_ROWS)
def test_ru_rows(n: int, expected: str) -> None:
    assert count_phrase(get_translator(Language.RU), Unit.ROW, n) == expected


@pytest.mark.parametrize(
    ("unit", "n", "expected"),
    [
        (Unit.HOUR, 1, "1 час"),
        (Unit.HOUR, 3, "3 часа"),
        (Unit.HOUR, 5, "5 часов"),
        (Unit.HOUR, 21, "21 час"),
        (Unit.MINUTE, 1, "1 минута"),
        (Unit.MINUTE, 2, "2 минуты"),
        (Unit.MINUTE, 15, "15 минут"),
        (Unit.MINUTE, 22, "22 минуты"),
    ],
)
def test_ru_time_units(unit: Unit, n: int, expected: str) -> None:
    assert count_phrase(get_translator(Language.RU), unit, n) == expected


@pytest.mark.parametrize(
    ("unit", "n", "expected"),
    [
        (Unit.ROW, 1, "1 ta qator"),
        (Unit.ROW, 5, "5 ta qator"),
        (Unit.HOUR, 3, "3 soat"),
        (Unit.MINUTE, 15, "15 daqiqa"),
    ],
)
def test_uz_has_single_form(unit: Unit, n: int, expected: str) -> None:
    assert count_phrase(get_translator(Language.UZ), unit, n) == expected


@pytest.mark.parametrize(
    ("unit", "n", "expected"),
    [
        (Unit.ROW, 1, "1 row"),
        (Unit.ROW, 2, "2 rows"),
        (Unit.ROW, 0, "0 rows"),
        (Unit.HOUR, 1, "1 hour"),
        (Unit.HOUR, 3, "3 hours"),
        (Unit.MINUTE, 1, "1 minute"),
        (Unit.MINUTE, 15, "15 minutes"),
    ],
)
def test_en_one_and_other(unit: Unit, n: int, expected: str) -> None:
    assert count_phrase(get_translator(Language.EN), unit, n) == expected


@pytest.mark.parametrize(
    ("language", "minutes", "approximate", "expected"),
    [
        (Language.RU, 15, False, "15 минут"),
        (Language.RU, 165, True, "почти 3 часа"),
        (Language.RU, 45, True, "почти 45 минут"),
        (Language.RU, 60, False, "1 час"),
        (Language.RU, 0, False, "0 минут"),
        (Language.UZ, 165, True, "deyarli 3 soat"),
        (Language.EN, 165, True, "almost 3 hours"),
        (Language.EN, 15, False, "15 minutes"),
    ],
)
def test_duration_phrase(
    language: Language, minutes: int, approximate: bool, expected: str
) -> None:
    assert duration_phrase(get_translator(language), minutes, approximate=approximate) == expected


def test_deadline_converted_to_tashkent() -> None:
    t = get_translator(Language.RU)
    utc = datetime.fromisoformat("2027-01-13T19:30:00+00:00")
    assert format_datetime(t, utc, ZoneInfo("Asia/Tashkent")) == "14 января 2027, 00:30"
