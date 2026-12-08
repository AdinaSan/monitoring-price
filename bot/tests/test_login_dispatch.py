"""Вход оператора целиком через диспетчер: ссылка -> контакт/текст -> приветствие или отказ."""

from datetime import UTC, datetime
from unittest.mock import AsyncMock

import pytest
from aiogram import Bot
from aiogram.fsm.storage.memory import MemoryStorage
from aiogram.types import Chat, Contact, Message, MessageEntity, Update, User

from app.clients.models import (
    ActivationRequest,
    ActivationResult,
    ActivationStatus,
    InvitationCheck,
    InvitationStatus,
    UserState,
)
from app.config.constants import Language
from app.i18n import Msg, get_translator
from app.main import build_dispatcher
from tests.conftest import (
    USER_ID,
    MemoryLanguageStore,
    MemoryStrangerStore,
    make_settings,
    user_status,
)

T = get_translator(Language.EN)
TOKEN = "tok_123"
PHONE = "998901234567"


class Session:
    """Один пользователь и диспетчер с общим FSM-хранилищем: апдейты идут друг за другом."""

    def __init__(self, monkeypatch: pytest.MonkeyPatch, backend: AsyncMock) -> None:
        self.answer = AsyncMock()
        monkeypatch.setattr(Message, "answer", self.answer)
        self.bot = Bot("123:abc")
        self.update_id = 0
        self.dispatcher = build_dispatcher(
            make_settings(),
            MemoryLanguageStore(Language.EN),
            backend,
            MemoryStrangerStore(),
            MemoryStorage(),
        )

    async def send(
        self, text: str | None = None, *, contact: Contact | None = None, command: bool = False
    ) -> None:
        self.update_id += 1
        entities = (
            [MessageEntity(type="bot_command", offset=0, length=text.split()[0].__len__())]
            if command and text
            else None
        )
        message = Message(
            message_id=self.update_id,
            date=datetime.now(UTC),
            chat=Chat(id=USER_ID, type="private"),
            from_user=User(id=USER_ID, is_bot=False, first_name="Dilnoza", language_code="en"),
            text=text,
            contact=contact,
            entities=entities,
        )
        await self.dispatcher.feed_update(
            self.bot, Update(update_id=self.update_id, message=message)
        )

    def texts(self) -> list[str]:
        return [call.args[0] for call in self.answer.await_args_list]


@pytest.fixture
def session(monkeypatch: pytest.MonkeyPatch, backend: AsyncMock) -> Session:
    backend.check_invitation.return_value = InvitationCheck(status=InvitationStatus.VALID)
    return Session(monkeypatch, backend)


def own_contact() -> Contact:
    return Contact(phone_number=PHONE, first_name="Dilnoza", user_id=USER_ID)


async def test_link_then_shared_phone_activates_with_wave(
    session: Session, backend: AsyncMock
) -> None:
    backend.activate.return_value = ActivationResult(
        status=ActivationStatus.ACTIVATED, operator_name="Dilnoza", wave=51
    )
    await session.send(f"/start {TOKEN}", command=True)
    await session.send(contact=own_contact())
    backend.activate.assert_awaited_once_with(
        ActivationRequest(token=TOKEN, telegram_id=USER_ID, phone=f"+{PHONE}", language=Language.EN)
    )
    assert session.texts() == [T(Msg.INVITE_HELLO), T(Msg.INVITE_WELCOME, name="Dilnoza", wave=51)]


async def test_manual_number_does_not_reach_backend_and_keeps_waiting(
    session: Session, backend: AsyncMock
) -> None:
    backend.activate.return_value = ActivationResult(status=ActivationStatus.ACTIVATED)
    await session.send(f"/start {TOKEN}", command=True)
    await session.send("+998 90 123 45 67")
    backend.activate.assert_not_awaited()
    assert session.texts()[-1] == T(Msg.INVITE_MANUAL_NUMBER)
    await session.send(contact=own_contact())
    backend.activate.assert_awaited_once()


async def test_foreign_contact_is_refused_then_own_contact_still_works(
    session: Session, backend: AsyncMock
) -> None:
    backend.activate.return_value = ActivationResult(status=ActivationStatus.ACTIVATED)
    await session.send(f"/start {TOKEN}", command=True)
    await session.send(contact=Contact(phone_number=PHONE, first_name="X", user_id=USER_ID + 1))
    assert session.texts()[-1] == T(Msg.INVITE_FOREIGN_CONTACT)
    backend.activate.assert_not_awaited()
    await session.send(contact=own_contact())
    backend.activate.assert_awaited_once()


async def test_phone_mismatch_ends_the_flow(session: Session, backend: AsyncMock) -> None:
    backend.activate.return_value = ActivationResult(status=ActivationStatus.PHONE_MISMATCH)
    await session.send(f"/start {TOKEN}", command=True)
    await session.send(contact=own_contact())
    assert session.texts()[-1] == T(Msg.INVITE_MISMATCH)
    await session.send(contact=own_contact())
    assert backend.activate.await_count == 1  # состояние сброшено: повторный контакт не принят


async def test_contact_without_a_started_invitation_is_ignored(
    session: Session, backend: AsyncMock
) -> None:
    await session.send(contact=own_contact())
    backend.activate.assert_not_awaited()
    session.answer.assert_not_awaited()


async def test_start_command_while_waiting_is_not_treated_as_a_manual_number(
    session: Session, backend: AsyncMock
) -> None:
    backend.get_user_status.return_value = user_status(UserState.UNKNOWN)
    await session.send(f"/start {TOKEN}", command=True)
    await session.send("/start", command=True)
    assert T(Msg.INVITE_MANUAL_NUMBER) not in session.texts()
    assert session.texts()[-1] == T(Msg.STRANGER_MESSAGE)


async def test_already_linked_operator_start_gets_tasks_button_not_a_new_login(
    session: Session, backend: AsyncMock
) -> None:
    backend.get_user_status.return_value = user_status(UserState.ACTIVE)
    await session.send("/start", command=True)
    assert session.texts() == [T(Msg.START_ACTIVE)]
    backend.check_invitation.assert_not_awaited()
    backend.activate.assert_not_awaited()


async def test_disabled_operator_with_old_link_is_told_access_is_off(
    session: Session, backend: AsyncMock
) -> None:
    """Отвязанному оператору ссылка уже `expired` (бэкенд гасит её), затем статус `revoked`."""
    backend.check_invitation.return_value = InvitationCheck(status=InvitationStatus.EXPIRED)
    await session.send(f"/start {TOKEN}", command=True)
    assert session.texts() == [T(Msg.INVITE_EXPIRED, hours=72)]
    backend.get_user_status.return_value = user_status(UserState.REVOKED)
    await session.send("/start", command=True)
    assert session.texts()[-1] == T(Msg.REVOKED_MESSAGE)


async def test_stranger_reply_has_no_system_details(session: Session, backend: AsyncMock) -> None:
    backend.check_invitation.return_value = InvitationCheck(status=InvitationStatus.NOT_FOUND)
    for language in Language:
        text = get_translator(language)(Msg.STRANGER_MESSAGE)
        assert not {"Korzinka", "Корзинка", "backend", "API", "token"} & set(text.split())
    await session.send(f"/start {TOKEN}", command=True)
    assert session.texts() == [T(Msg.STRANGER_MESSAGE)]
