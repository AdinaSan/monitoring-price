"""Язык (BOT-1.09) и Redis-память «посторонний уже получил ответ»."""

from unittest.mock import AsyncMock

from aiogram.fsm.context import FSMContext
from aiogram.types import InlineKeyboardMarkup, ReplyKeyboardMarkup

from app.clients import BackendUnavailableError
from app.clients.models import UserState
from app.config.constants import STRANGER_REDIS_KEY_PREFIX, Language
from app.handlers.language import cmd_language, pick_language
from app.i18n import Msg, get_translator
from app.keyboards import LanguageCallback
from app.services.stranger_store import RedisStrangerStore
from app.states import Onboarding
from tests.conftest import USER_ID, MemoryLanguageStore, make_callback, make_message, user_status


async def test_language_command_for_active_user(backend: AsyncMock, fsm: FSMContext) -> None:
    backend.get_user_status.return_value = user_status(UserState.ACTIVE)
    message = make_message("/language")
    await cmd_language(message, fsm, get_translator(Language.RU), backend)
    markup = message.answer.await_args.kwargs["reply_markup"]
    assert isinstance(markup, InlineKeyboardMarkup)
    assert [b.callback_data for b in markup.inline_keyboard[0]] == ["lang:ru", "lang:uz", "lang:en"]


async def test_language_command_silent_for_stranger(backend: AsyncMock, fsm: FSMContext) -> None:
    message = make_message("/language")
    await cmd_language(message, fsm, get_translator(Language.RU), backend)
    message.answer.assert_not_awaited()


async def test_language_command_allowed_while_waiting_contact(
    backend: AsyncMock, fsm: FSMContext
) -> None:
    await fsm.set_state(Onboarding.waiting_contact)
    message = make_message("/language")
    await cmd_language(message, fsm, get_translator(Language.RU), backend)
    message.answer.assert_awaited_once()
    backend.get_user_status.assert_not_awaited()


async def test_pick_language_saves_in_redis_and_backend(
    backend: AsyncMock, fsm: FSMContext
) -> None:
    query, store = make_callback(), MemoryLanguageStore()
    await pick_language(query, LanguageCallback(code=Language.UZ), fsm, store, backend)
    assert store.value == "uz"
    backend.save_language.assert_awaited_once_with(USER_ID, Language.UZ)
    assert "Til oʻzgartirildi" in query.message.edit_text.await_args.args[0]
    query.message.answer.assert_not_awaited()


async def test_pick_language_survives_backend_failure(backend: AsyncMock, fsm: FSMContext) -> None:
    backend.save_language.side_effect = BackendUnavailableError("down")
    query, store = make_callback(), MemoryLanguageStore()
    await pick_language(query, LanguageCallback(code=Language.EN), fsm, store, backend)
    assert store.value == "en"
    assert "Language changed" in query.message.edit_text.await_args.args[0]


async def test_pick_language_while_waiting_repeats_invitation(
    backend: AsyncMock, fsm: FSMContext
) -> None:
    await fsm.set_state(Onboarding.waiting_contact)
    query = make_callback()
    await pick_language(
        query, LanguageCallback(code=Language.EN), fsm, MemoryLanguageStore(), backend
    )
    t = get_translator(Language.EN)
    assert query.message.answer.await_args.args[0] == t(Msg.INVITE_HELLO)
    assert isinstance(query.message.answer.await_args.kwargs["reply_markup"], ReplyKeyboardMarkup)


async def test_redis_stranger_store_uses_set_nx_with_ttl() -> None:
    redis = AsyncMock()
    redis.set.side_effect = [True, None]
    store = RedisStrangerStore(redis, ttl_seconds=600)
    assert await store.claim_first_reply(42) is True
    assert await store.claim_first_reply(42) is False
    redis.set.assert_awaited_with(f"{STRANGER_REDIS_KEY_PREFIX}:42", "1", nx=True, ex=600)
