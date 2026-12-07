"""Общие шаги входа: приглашение принято, ответ тем, у кого приглашения нет."""

import structlog
from aiogram.fsm.context import FSMContext
from aiogram.types import Message, ReplyKeyboardRemove

from app.clients import BackendClient
from app.clients.errors import BackendError
from app.clients.models import UserState
from app.config import Settings
from app.i18n import Msg, Translator
from app.keyboards import contact_keyboard, tasks_keyboard
from app.services.stranger_store import StrangerStore
from app.states import TOKEN_KEY, Onboarding

log = structlog.get_logger(__name__)


async def ask_contact(message: Message, state: FSMContext, t: Translator, token: str) -> None:
    """Запоминает токен, ждёт контакт и просит поделиться номером кнопкой."""
    await state.set_state(Onboarding.waiting_contact)
    await state.update_data({TOKEN_KEY: token})
    await message.answer(t(Msg.INVITE_HELLO), reply_markup=contact_keyboard(t))


async def answer_without_invitation(
    message: Message,
    user_id: int,
    t: Translator,
    backend: BackendClient,
    stranger_store: StrangerStore,
    settings: Settings,
) -> None:
    """`/start` без действующего приглашения: по статусу в системе.

    Активный оператор получает кнопку Mini App, отключённый — «доступ отключён»,
    посторонний — «только по приглашению» один раз (Q-25), дальше бот молчит.
    """
    status = await backend.get_user_status(user_id)
    if status.state is UserState.ACTIVE:
        await _unblock_quietly(backend, user_id)
        await message.answer(
            t(Msg.START_ACTIVE), reply_markup=tasks_keyboard(t, str(settings.mini_app_url))
        )
    elif status.state is UserState.REVOKED:
        await message.answer(t(Msg.REVOKED_MESSAGE), reply_markup=ReplyKeyboardRemove())
    elif await stranger_store.claim_first_reply(user_id):
        await message.answer(t(Msg.STRANGER_MESSAGE))


async def _unblock_quietly(backend: BackendClient, user_id: int) -> None:
    """Снять отметку «бот заблокирован»; сбой не мешает ответить пользователю."""
    try:
        await backend.mark_unblocked(user_id)
    except BackendError as exc:
        log.warning("bot_unblock_failed", telegram_id=user_id, error=str(exc))
