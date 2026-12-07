"""Кнопка меню чата, открывающая Mini App (setChatMenuButton)."""

from aiogram import Bot
from aiogram.types import MenuButtonWebApp, WebAppInfo

from app.config.constants import Language
from app.i18n import Msg, get_translator


async def setup_menu_button(bot: Bot, mini_app_url: str, language: Language) -> None:
    """Ставит кнопку по умолчанию для всех чатов; подпись — на языке по умолчанию."""
    text = get_translator(language)(Msg.MENU_TASKS)
    button = MenuButtonWebApp(text=text, web_app=WebAppInfo(url=mini_app_url))
    await bot.set_chat_menu_button(menu_button=button)
