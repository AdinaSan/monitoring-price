"""/start: приглашение, посторонний, отключённый, активный."""

from unittest.mock import AsyncMock

import pytest
from aiogram.filters import CommandObject
from aiogram.fsm.context import FSMContext
from aiogram.types import InlineKeyboardMarkup, ReplyKeyboardMarkup

from app.clients import BackendUnavailableError
from app.clients.models import InvitationCheck, InvitationStatus, UserState
from app.config.constants import Language
from app.handlers.start import cmd_start
from app.i18n import Msg, get_translator
from app.states import TOKEN_KEY, Onboarding
from tests.conftest import (
    MINI_APP_URL,
    USER_ID,
    MemoryLanguageStore,
    MemoryStrangerStore,
    make_message,
    make_settings,
    user_status,
)

T = get_translator(Language.RU)


def command(args: str | None) -> CommandObject:
    return CommandObject(prefix="/", command="start", args=args)


async def run_start(
    args: str | None,
    backend: AsyncMock,
    fsm: FSMContext,
    stranger_store: MemoryStrangerStore,
    language_store: MemoryLanguageStore | None = None,
    message: AsyncMock | None = None,
) -> AsyncMock:
    message = message or make_message("/start")
    await cmd_start(
        message,
        command(args),
        fsm,
        T,
        backend,
        language_store or MemoryLanguageStore(Language.RU),
        stranger_store,
        make_settings(),
    )
    return message


async def test_valid_token_asks_contact_with_request_button(
    backend: AsyncMock, fsm: FSMContext, stranger_store: MemoryStrangerStore
) -> None:
    backend.check_invitation.return_value = InvitationCheck(status=InvitationStatus.VALID)
    message = await run_start("tok_123", backend, fsm, stranger_store)
    backend.check_invitation.assert_awaited_once_with("tok_123")
    kwargs = message.answer.await_args.kwargs
    assert message.answer.await_args.args[0] == T(Msg.INVITE_HELLO)
    markup = kwargs["reply_markup"]
    assert isinstance(markup, ReplyKeyboardMarkup)
    button = markup.keyboard[0][0]
    assert button.request_contact is True
    assert button.text == T(Msg.INVITE_SHARE_BUTTON)
    assert await fsm.get_state() == Onboarding.waiting_contact.state
    assert (await fsm.get_data())[TOKEN_KEY] == "tok_123"
    backend.get_user_status.assert_not_awaited()


async def test_first_start_offers_language_when_not_chosen(
    backend: AsyncMock, fsm: FSMContext, stranger_store: MemoryStrangerStore
) -> None:
    backend.check_invitation.return_value = InvitationCheck(status=InvitationStatus.VALID)
    message = await run_start("tok", backend, fsm, stranger_store, MemoryLanguageStore())
    assert message.answer.await_count == 2
    second = message.answer.await_args_list[1]
    assert second.args[0] == T(Msg.LANGUAGE_CHOOSE)
    assert isinstance(second.kwargs["reply_markup"], InlineKeyboardMarkup)


async def test_expired_and_used_invitation_show_expired_text(
    backend: AsyncMock, fsm: FSMContext, stranger_store: MemoryStrangerStore
) -> None:
    for status in (InvitationStatus.EXPIRED, InvitationStatus.USED):
        backend.check_invitation.return_value = InvitationCheck(status=status, ttl_hours=48)
        message = await run_start("tok", backend, fsm, stranger_store)
        message.answer.assert_awaited_once_with(T(Msg.INVITE_EXPIRED, hours=48))
    backend.check_invitation.return_value = InvitationCheck(status=InvitationStatus.EXPIRED)
    message = await run_start("tok", backend, fsm, stranger_store)
    message.answer.assert_awaited_once_with(T(Msg.INVITE_EXPIRED, hours=72))
    assert await fsm.get_state() is None


async def test_stranger_first_start_gets_invitation_only_then_silence(
    backend: AsyncMock, fsm: FSMContext, stranger_store: MemoryStrangerStore
) -> None:
    first = await run_start(None, backend, fsm, stranger_store)
    first.answer.assert_awaited_once_with(T(Msg.STRANGER_MESSAGE))
    second = await run_start(None, backend, fsm, stranger_store)
    second.answer.assert_not_awaited()


async def test_unknown_token_is_treated_as_stranger(
    backend: AsyncMock, fsm: FSMContext, stranger_store: MemoryStrangerStore
) -> None:
    backend.check_invitation.return_value = InvitationCheck(status=InvitationStatus.NOT_FOUND)
    message = await run_start("garbage", backend, fsm, stranger_store)
    message.answer.assert_awaited_once_with(T(Msg.STRANGER_MESSAGE))
    assert "korzinka" not in T(Msg.STRANGER_MESSAGE).lower()


async def test_token_with_path_chars_never_reaches_backend(
    backend: AsyncMock, fsm: FSMContext, stranger_store: MemoryStrangerStore
) -> None:
    message = await run_start("../admin", backend, fsm, stranger_store)
    backend.check_invitation.assert_not_awaited()
    message.answer.assert_awaited_once_with(T(Msg.STRANGER_MESSAGE))


async def test_revoked_user_gets_revoked_text(
    backend: AsyncMock, fsm: FSMContext, stranger_store: MemoryStrangerStore
) -> None:
    backend.get_user_status.return_value = user_status(UserState.REVOKED)
    message = await run_start(None, backend, fsm, stranger_store)
    assert message.answer.await_args.args[0] == T(Msg.REVOKED_MESSAGE)
    assert stranger_store.seen == set()


async def test_active_user_gets_mini_app_button(
    backend: AsyncMock, fsm: FSMContext, stranger_store: MemoryStrangerStore
) -> None:
    backend.get_user_status.return_value = user_status(UserState.ACTIVE)
    message = await run_start(None, backend, fsm, stranger_store)
    markup = message.answer.await_args.kwargs["reply_markup"]
    button = markup.inline_keyboard[0][0]
    assert button.web_app.url == MINI_APP_URL
    assert button.text == T(Msg.INVITE_TASKS_BUTTON)


async def test_active_user_start_clears_bot_blocked_mark(
    backend: AsyncMock, fsm: FSMContext, stranger_store: MemoryStrangerStore
) -> None:
    backend.get_user_status.return_value = user_status(UserState.ACTIVE)
    await run_start(None, backend, fsm, stranger_store)
    backend.mark_unblocked.assert_awaited_once_with(USER_ID)


async def test_unblock_failure_does_not_break_start(
    backend: AsyncMock, fsm: FSMContext, stranger_store: MemoryStrangerStore
) -> None:
    backend.get_user_status.return_value = user_status(UserState.ACTIVE)
    backend.mark_unblocked.side_effect = BackendUnavailableError("down")
    message = await run_start(None, backend, fsm, stranger_store)
    message.answer.assert_awaited_once()


async def test_backend_error_propagates_to_error_handler(
    backend: AsyncMock, fsm: FSMContext, stranger_store: MemoryStrangerStore
) -> None:
    backend.get_user_status.side_effect = BackendUnavailableError("down")
    with pytest.raises(BackendUnavailableError):
        await run_start(None, backend, fsm, stranger_store)
    assert USER_ID not in stranger_store.seen
