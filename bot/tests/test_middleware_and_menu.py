from typing import Any
from unittest.mock import AsyncMock, MagicMock

from aiogram import Bot
from aiogram.types import MenuButtonWebApp, TelegramObject, User

from app.config.constants import Language
from app.i18n import Msg
from app.middlewares.i18n import I18nMiddleware
from app.services.menu_button import setup_menu_button


class MemoryStore:
    def __init__(self, value: str | None = None) -> None:
        self.value = value

    async def get(self, telegram_id: int) -> str | None:
        return self.value

    async def set(self, telegram_id: int, language: Language) -> None:
        self.value = language.value


async def run_middleware(store: MemoryStore, user: User | None) -> dict[str, Any]:
    captured: dict[str, Any] = {}

    async def handler(event: TelegramObject, data: dict[str, Any]) -> None:
        captured.update(data)

    middleware = I18nMiddleware(store, Language.RU)
    await middleware(handler, MagicMock(spec=TelegramObject), {"event_from_user": user})
    return captured


def user(code: str | None) -> User:
    return User(id=1, is_bot=False, first_name="A", language_code=code)


async def test_stored_choice_wins_over_telegram_language() -> None:
    data = await run_middleware(MemoryStore("uz"), user("en"))
    assert data["lang"] is Language.UZ
    assert "Til" in data["t"](Msg.LANGUAGE_CHANGED, language="x")


async def test_falls_back_to_telegram_language() -> None:
    assert (await run_middleware(MemoryStore(), user("en-US")))["lang"] is Language.EN


async def test_falls_back_to_default() -> None:
    assert (await run_middleware(MemoryStore(), user("de")))["lang"] is Language.RU
    assert (await run_middleware(MemoryStore(), None))["lang"] is Language.RU


async def test_menu_button_points_to_mini_app() -> None:
    bot = MagicMock(spec=Bot)
    bot.set_chat_menu_button = AsyncMock()
    await setup_menu_button(bot, "https://app.example.com", Language.EN)
    button = bot.set_chat_menu_button.await_args.kwargs["menu_button"]
    assert isinstance(button, MenuButtonWebApp)
    assert button.web_app.url == "https://app.example.com"
    assert button.text == "Tasks"
