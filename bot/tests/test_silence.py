"""Сквозные проверки через Dispatcher: тишина постороннего, FSM, сбой бэкенда."""

from datetime import UTC, datetime
from unittest.mock import AsyncMock

import pytest
from aiogram import Bot
from aiogram.fsm.storage.memory import MemoryStorage
from aiogram.types import Chat, Contact, Message, MessageEntity, Update, User

from app.clients import BackendUnavailableError
from app.clients.models import (
    ActivationResult,
    ActivationStatus,
    InvitationCheck,
    InvitationStatus,
    UserState,
)
from app.main import build_dispatcher
from tests.conftest import (
    USER_ID,
    MemoryLanguageStore,
    MemoryStrangerStore,
    make_settings,
    user_status,
)


def make_update(update_id: int, text: str | None = None, contact: Contact | None = None) -> Update:
    entities = None
    if text and text.startswith("/"):
        entities = [MessageEntity(type="bot_command", offset=0, length=len(text.split()[0]))]
    message = Message(
        message_id=update_id,
        date=datetime.now(UTC),
        chat=Chat(id=USER_ID, type="private"),
        from_user=User(id=USER_ID, is_bot=False, first_name="A", language_code="en"),
        text=text,
        entities=entities,
        contact=contact,
    )
    return Update(update_id=update_id, message=message)


@pytest.fixture
def answer(monkeypatch: pytest.MonkeyPatch) -> AsyncMock:
    mock = AsyncMock()
    monkeypatch.setattr(Message, "answer", mock)
    return mock


async def feed(backend: AsyncMock, store: MemoryStrangerStore, *updates: Update) -> None:
    dispatcher = build_dispatcher(
        make_settings(), MemoryLanguageStore(), backend, store, MemoryStorage()
    )
    bot = Bot("123:abc")
    for update in updates:
        await dispatcher.feed_update(bot, update)


async def test_stranger_answered_once_then_silent_to_everything(
    backend: AsyncMock, answer: AsyncMock
) -> None:
    store = MemoryStrangerStore()
    contact = Contact(phone_number="998901234567", first_name="A", user_id=USER_ID)
    await feed(
        backend,
        store,
        make_update(1, "/start"),
        make_update(2, "Здравствуйте, мне нужен доступ"),
        make_update(3, "+998901234567"),
        make_update(4, contact=contact),
        make_update(5, "/start"),
        make_update(6, "/language"),
    )
    assert answer.await_count == 1
    assert "invitation only" in answer.await_args.args[0]
    backend.activate.assert_not_awaited()


async def test_full_invitation_flow_through_dispatcher(
    backend: AsyncMock, answer: AsyncMock
) -> None:
    backend.check_invitation.return_value = InvitationCheck(status=InvitationStatus.VALID)
    backend.activate.return_value = ActivationResult(status=ActivationStatus.PHONE_MISMATCH)
    contact = Contact(phone_number="998901234567", first_name="A", user_id=USER_ID)
    await feed(
        backend,
        MemoryStrangerStore(),
        make_update(1, "/start abc"),
        make_update(2, "+998901234567"),
        make_update(3, contact=contact),
        make_update(4, contact=contact),
    )
    texts = [call.args[0] for call in answer.await_args_list]
    assert "Share your phone number" in texts[0]
    assert "Tilni tanlang" in texts[1]  # язык ещё не выбран
    assert "No need to type" in texts[2]
    assert "does not match" in texts[3]
    assert len(texts) == 4  # после mismatch контакт вне ожидания — тишина
    backend.activate.assert_awaited_once()


async def test_backend_failure_gets_generic_error(backend: AsyncMock, answer: AsyncMock) -> None:
    backend.get_user_status.side_effect = BackendUnavailableError("down")
    await feed(backend, MemoryStrangerStore(), make_update(1, "/start"))
    assert "went wrong" in answer.await_args.args[0]


async def test_revoked_user_start_then_silence(backend: AsyncMock, answer: AsyncMock) -> None:
    backend.get_user_status.return_value = user_status(UserState.REVOKED)
    await feed(
        backend,
        MemoryStrangerStore(),
        make_update(1, "/start"),
        make_update(2, "Почему не открывается список?"),
    )
    assert answer.await_count == 1
    assert "disabled" in answer.await_args.args[0]


async def test_language_command_for_known_user_only(backend: AsyncMock, answer: AsyncMock) -> None:
    backend.get_user_status.return_value = user_status(UserState.ACTIVE)
    await feed(backend, MemoryStrangerStore(), make_update(1, "/language"))
    assert "Tilni tanlang" in answer.await_args.args[0]
