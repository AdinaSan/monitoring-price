"""Числа с существительными: «1 строка / 2 строки / 5 строк», «3 часа», «15 минут»."""

from enum import StrEnum
from typing import Final

from app.i18n.formatting import PluralForm, plural_form
from app.i18n.keys import Msg
from app.i18n.translator import Translator

MINUTES_PER_HOUR: Final = 60


class Unit(StrEnum):
    """Существительные, которые бот склоняет вместе с числом."""

    MINUTE = "minute"
    HOUR = "hour"
    ROW = "row"
    # «принял 1 строку», «вернули 1 строку» — винительный падеж (в русском отличается у «1»).
    ROW_ACCUSATIVE = "row_accusative"
    TIMES = "times"


_UNIT_MESSAGES: Final[dict[Unit, dict[PluralForm, Msg]]] = {
    Unit.MINUTE: {
        PluralForm.ONE: Msg.UNIT_MINUTE_ONE,
        PluralForm.FEW: Msg.UNIT_MINUTE_FEW,
        PluralForm.MANY: Msg.UNIT_MINUTE_MANY,
        PluralForm.OTHER: Msg.UNIT_MINUTE_OTHER,
    },
    Unit.HOUR: {
        PluralForm.ONE: Msg.UNIT_HOUR_ONE,
        PluralForm.FEW: Msg.UNIT_HOUR_FEW,
        PluralForm.MANY: Msg.UNIT_HOUR_MANY,
        PluralForm.OTHER: Msg.UNIT_HOUR_OTHER,
    },
    Unit.ROW: {
        PluralForm.ONE: Msg.UNIT_ROW_ONE,
        PluralForm.FEW: Msg.UNIT_ROW_FEW,
        PluralForm.MANY: Msg.UNIT_ROW_MANY,
        PluralForm.OTHER: Msg.UNIT_ROW_OTHER,
    },
    Unit.ROW_ACCUSATIVE: {
        PluralForm.ONE: Msg.UNIT_ROW_ACC_ONE,
        PluralForm.FEW: Msg.UNIT_ROW_ACC_FEW,
        PluralForm.MANY: Msg.UNIT_ROW_ACC_MANY,
        PluralForm.OTHER: Msg.UNIT_ROW_ACC_OTHER,
    },
    Unit.TIMES: {
        PluralForm.ONE: Msg.UNIT_TIMES_ONE,
        PluralForm.FEW: Msg.UNIT_TIMES_FEW,
        PluralForm.MANY: Msg.UNIT_TIMES_MANY,
        PluralForm.OTHER: Msg.UNIT_TIMES_OTHER,
    },
}


def count_phrase(t: Translator, unit: Unit, count: int) -> str:
    """Число с существительным в нужной форме языка `t`: «5 строк», «2 часа»."""
    return t(_UNIT_MESSAGES[unit][plural_form(t.language, count)], count=count)


def duration_phrase(t: Translator, minutes: int, *, approximate: bool = False) -> str:
    """Минуты до часа, дальше — часы (округление до ближайшего); `approximate` — «почти …»."""
    if minutes >= MINUTES_PER_HOUR:
        hours = max(1, (minutes + MINUTES_PER_HOUR // 2) // MINUTES_PER_HOUR)
        phrase = count_phrase(t, Unit.HOUR, hours)
    else:
        phrase = count_phrase(t, Unit.MINUTE, max(0, minutes))
    return t(Msg.UNIT_ALMOST, value=phrase) if approximate else phrase
