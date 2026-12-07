"""Локализованные даты и множественное число для текстов уведомлений."""

from datetime import datetime
from enum import StrEnum
from zoneinfo import ZoneInfo

from app.config.constants import Language
from app.i18n.keys import Msg
from app.i18n.translator import Translator

MONTH_SEPARATOR = "|"
TIME_FORMAT = "%H:%M"
RU_ONE_MOD, RU_FEW_FROM, RU_FEW_TO, RU_TEEN_FROM, RU_TEEN_TO = 1, 2, 4, 11, 14


class PluralForm(StrEnum):
    """Категории множественного числа (CLDR), нужные нашим языкам."""

    ONE = "one"
    FEW = "few"
    MANY = "many"
    OTHER = "other"


def plural_form(language: Language, n: int) -> PluralForm:
    """ru: 1 / 2-4 / 5-20 с исключением 11-14; en: 1 / остальное; uz: одна форма."""
    if language is Language.EN:
        return PluralForm.ONE if n == 1 else PluralForm.OTHER
    if language is Language.RU:
        last, last_two = n % 10, n % 100
        if RU_TEEN_FROM <= last_two <= RU_TEEN_TO:
            return PluralForm.MANY
        if last == RU_ONE_MOD:
            return PluralForm.ONE
        if RU_FEW_FROM <= last <= RU_FEW_TO:
            return PluralForm.FEW
        return PluralForm.MANY
    return PluralForm.OTHER


_MORE_STORES: dict[PluralForm, Msg] = {
    PluralForm.ONE: Msg.NOTIFY_MORE_STORES_ONE,
    PluralForm.FEW: Msg.NOTIFY_MORE_STORES_FEW,
    PluralForm.MANY: Msg.NOTIFY_MORE_STORES_MANY,
    PluralForm.OTHER: Msg.NOTIFY_MORE_STORES_OTHER,
}


def more_stores(t: Translator, count: int) -> str:
    """«и ещё N маркетов» с правильной формой."""
    return t(_MORE_STORES[plural_form(t.language, count)], count=count)


def format_datetime(t: Translator, value: datetime, tz: ZoneInfo) -> str:
    """Дата и время в часовом поясе `tz` по шаблону языка; наивное время считаем в `tz`."""
    local = value.astimezone(tz) if value.tzinfo else value.replace(tzinfo=tz)
    months = t(Msg.FORMAT_MONTHS).split(MONTH_SEPARATOR)
    return t(
        Msg.FORMAT_DATETIME,
        day=local.day,
        month=months[local.month - 1],
        year=local.year,
        time=local.strftime(TIME_FORMAT),
    )
