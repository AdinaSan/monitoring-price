"""Inline-клавиатура выбора языка."""

from aiogram.filters.callback_data import CallbackData
from aiogram.types import InlineKeyboardMarkup
from aiogram.utils.keyboard import InlineKeyboardBuilder

from app.config.constants import (
    LANGUAGE_CALLBACK_PREFIX,
    LANGUAGE_LABELS,
    SUPPORTED_LANGUAGES,
    Language,
)


class LanguageCallback(CallbackData, prefix=LANGUAGE_CALLBACK_PREFIX):
    """Данные кнопки выбора языка."""

    code: Language


def language_keyboard() -> InlineKeyboardMarkup:
    """По кнопке на язык; подписи — собственные названия языков."""
    builder = InlineKeyboardBuilder()
    for language in SUPPORTED_LANGUAGES:
        builder.button(
            text=LANGUAGE_LABELS[language], callback_data=LanguageCallback(code=language)
        )
    builder.adjust(len(SUPPORTED_LANGUAGES))
    return builder.as_markup()
