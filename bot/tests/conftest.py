"""Общие заглушки: бэкенд без сети, FSM в памяти, Redis-хранилища в памяти."""

from unittest.mock import AsyncMock, MagicMock

import pytest
from aiogram.fsm.context import FSMContext
from aiogram.fsm.storage.base import StorageKey
from aiogram.fsm.storage.memory import MemoryStorage
from aiogram.types import CallbackQuery, Contact, Message

from app.clients import BackendClient
from app.clients.models import UserState, UserStatus
from app.config import Settings
from app.config.constants import Language

USER_ID = 555
MINI_APP_URL = "https://app.example.com/"


class MemoryStrangerStore:
    """Как RedisStrangerStore: первый вызов True, дальше False."""

    def __init__(self) -> None:
        self.seen: set[int] = set()

    async def claim_first_reply(self, telegram_id: int) -> bool:
        if telegram_id in self.seen:
            return False
        self.seen.add(telegram_id)
        return True


class MemoryLanguageStore:
    def __init__(self, initial: Language | None = None) -> None:
        self.value: str | None = initial.value if initial else None

    async def get(self, telegram_id: int) -> str | None:
        return self.value

    async def set(self, telegram_id: int, language: Language) -> None:
        self.value = language.value


def make_settings() -> Settings:
    return Settings(
        _env_file=None,
        bot_token="123:abc",
        backend_api_url="http://backend/api/v1",
        backend_service_token="svc",
        mini_app_url=MINI_APP_URL,
    )


def make_message(
    text: str | None = None, *, contact: Contact | None = None, user_id: int = USER_ID
) -> MagicMock:
    message = MagicMock(spec=Message)
    message.answer = AsyncMock()
    message.edit_text = AsyncMock()
    message.from_user = MagicMock(id=user_id, first_name="Dilnoza")
    message.text = text
    message.contact = contact
    return message


def make_callback() -> MagicMock:
    query = MagicMock(spec=CallbackQuery)
    query.from_user = MagicMock(id=USER_ID)
    query.message = make_message()
    query.answer = AsyncMock()
    return query


def user_status(state: UserState) -> UserStatus:
    return UserStatus(telegram_id=USER_ID, state=state)


@pytest.fixture
def backend() -> AsyncMock:
    mock = AsyncMock(spec=BackendClient)
    mock.get_user_status.return_value = user_status(UserState.UNKNOWN)
    return mock


@pytest.fixture
def fsm() -> FSMContext:
    key = StorageKey(bot_id=1, chat_id=USER_ID, user_id=USER_ID)
    return FSMContext(storage=MemoryStorage(), key=key)


@pytest.fixture
def stranger_store() -> MemoryStrangerStore:
    return MemoryStrangerStore()
