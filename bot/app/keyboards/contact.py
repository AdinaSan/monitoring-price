"""Reply-клавиатура запроса контакта и inline-кнопка Mini App."""

from aiogram.types import (
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    KeyboardButton,
    ReplyKeyboardMarkup,
    WebAppInfo,
)

from app.i18n import Msg, Translator


def contact_keyboard(t: Translator) -> ReplyKeyboardMarkup:
    """Одна кнопка «Поделиться номером» (request_contact), исчезает после нажатия."""
    return ReplyKeyboardMarkup(
        keyboard=[[KeyboardButton(text=t(Msg.INVITE_SHARE_BUTTON), request_contact=True)]],
        resize_keyboard=True,
        one_time_keyboard=True,
    )


def tasks_keyboard(t: Translator, mini_app_url: str) -> InlineKeyboardMarkup:
    """Кнопка «Мои задания», открывающая Mini App."""
    button = InlineKeyboardButton(
        text=t(Msg.INVITE_TASKS_BUTTON), web_app=WebAppInfo(url=mini_app_url)
    )
    return InlineKeyboardMarkup(inline_keyboard=[[button]])
