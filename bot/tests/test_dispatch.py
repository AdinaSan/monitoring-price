"""Сквозная проверка: Update -> middleware языка -> роутеры -> ответ."""

from datetime import UTC, datetime
from unittest.mock import AsyncMock

import pytest
from aiogram import Bot
from aiogram.fsm.storage.memory import MemoryStorage
from aiogram.types import Chat, Message, MessageEntity, Update, User

from app.config import Settings
from app.config.constants import Language
from app.main import build_dispatcher
from app.services.language_store import LanguageStore
from tests.conftest import MemoryStrangerStore


class MemoryStore:
    async def get(self, telegram_id: int) -> str | None:
        return None

    async def set(self, telegram_id: int, language: Language) -> None:
        return None


def make_settings() -> Settings:
    return Settings(
        _env_file=None,
        bot_token="123:abc",
        backend_api_url="http://backend/api/v1",
        backend_service_token="svc",
        mini_app_url="https://app.example.com",
    )


async def test_start_update_gets_localized_stranger_reply(
    monkeypatch: pytest.MonkeyPatch, backend: AsyncMock
) -> None:
    answer = AsyncMock()
    monkeypatch.setattr(Message, "answer", answer)
    store: LanguageStore = MemoryStore()
    dispatcher = build_dispatcher(
        make_settings(), store, backend, MemoryStrangerStore(), MemoryStorage()
    )
    message = Message(
        message_id=1,
        date=datetime.now(UTC),
        chat=Chat(id=9, type="private"),
        from_user=User(id=9, is_bot=False, first_name="A", language_code="en"),
        text="/start",
        entities=[MessageEntity(type="bot_command", offset=0, length=6)],
    )
    await dispatcher.feed_update(Bot("123:abc"), Update(update_id=1, message=message))
    assert "invitation only" in answer.await_args.args[0]
