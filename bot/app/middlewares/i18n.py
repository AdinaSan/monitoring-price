"""Определение языка: сохранённый выбор -> язык Telegram -> язык по умолчанию."""

from collections.abc import Awaitable, Callable
from typing import Any

from aiogram import BaseMiddleware
from aiogram.types import TelegramObject, User

from app.config.constants import Language
from app.i18n import get_translator, resolve_language
from app.services.language_store import LanguageStore


class I18nMiddleware(BaseMiddleware):
    """Кладёт в данные хендлера `lang` и переводчик `t`."""

    def __init__(self, store: LanguageStore, default_language: Language) -> None:
        self._store = store
        self._default = default_language

    async def __call__(
        self,
        handler: Callable[[TelegramObject, dict[str, Any]], Awaitable[Any]],
        event: TelegramObject,
        data: dict[str, Any],
    ) -> Any:
        user: User | None = data.get("event_from_user")
        stored = await self._store.get(user.id) if user else None
        lang = resolve_language(stored, user.language_code if user else None, self._default)
        data["lang"] = lang
        data["t"] = get_translator(lang)
        return await handler(event, data)
